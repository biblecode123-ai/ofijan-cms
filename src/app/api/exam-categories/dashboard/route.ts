import { NextRequest, NextResponse } from "next/server";

const categoryDashboard = {
  overview: {
    total_categories: 4,
    active_categories: 3,
    total_exams: 28,
    total_questions: 870
  },
  recent_activity: [
    { id: 1, action: "New exam created", category: "Real Exam", time: "2 hours ago" },
    { id: 2, action: "Questions added", category: "Daily Quiz", time: "5 hours ago" },
    { id: 3, action: "Category updated", category: "Practice Test", time: "1 day ago" }
  ],
  top_categories: [
    { id: 1, name: "Real Exam", exams: 12, questions: 450 },
    { id: 2, name: "Daily Quiz", exams: 8, questions: 120 },
    { id: 3, name: "Practice Test", exams: 5, questions: 200 }
  ]
};

export async function GET() {
  try {
    return NextResponse.json({
      success: true,
      data: categoryDashboard
    });
  } catch (error) {
    console.error("[GET /exam-categories/dashboard] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch category dashboard" },
      { status: 500 }
    );
  }
}