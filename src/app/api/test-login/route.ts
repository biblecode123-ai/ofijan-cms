import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    console.log('[Test Login] Received:', body);
    
    // Simple test response
    return NextResponse.json({
      success: true,
      message: "Test login successful",
      data: {
        user: {
          id: 'test-1',
          name: 'Test User',
          email: body.email,
          role: 'admin',
          is_active: true,
          must_change_password: false,
          email_verified_at: '2024-01-01T00:00:00Z'
        },
        token: 'test-token-12345'
      }
    });
  } catch (error: any) {
    console.error('[Test Login] Error:', error);
    return NextResponse.json(
      { error: "Test login failed", message: error.message },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({ message: "Test login endpoint working" });
}
