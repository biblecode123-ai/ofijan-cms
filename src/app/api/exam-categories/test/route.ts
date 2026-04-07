import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  try {
    return NextResponse.json({
      success: true,
      message: "Exam categories API is working",
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("[GET /exam-categories/test] Error:", error);
    return NextResponse.json(
      { error: "Test endpoint failed" },
      { status: 500 }
    );
  }
}