import { NextRequest, NextResponse } from 'next/server';

// GET /api/ai-import/history - Get AI import history
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get('page') || '1');
    const per_page = parseInt(searchParams.get('per_page') || '10');
    const search = searchParams.get('search');

    // TODO: Fetch import history from database
    const response = {
      data: [],
      current_page: page,
      last_page: 1,
      total: 0,
      per_page: per_page
    };

    return NextResponse.json(response);
  } catch (error: any) {
    console.error('Error fetching import history:', error);
    return NextResponse.json(
      { error: 'Failed to fetch history', message: error.message },
      { status: 500 }
    );
  }
}
