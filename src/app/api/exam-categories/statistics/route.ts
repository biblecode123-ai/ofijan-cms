import { NextRequest, NextResponse } from "next/server";

const categoryStats = {
  total_categories: 4,
  total_exams: 28,
  total_questions: 870,
  total_topics: 58,
  active_categories: 3,
  inactive_categories: 1
};

export async function GET() {
  try {
    return NextResponse.json({
      success: true,
      data: categoryStats
    });
  } catch (error) {
    console.error("[GET /exam-categories/statistics] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch category statistics" },
      { status: 500 }
    );
  }
}