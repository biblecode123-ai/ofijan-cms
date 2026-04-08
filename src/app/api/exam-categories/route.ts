import { NextRequest, NextResponse } from "next/server";

const examCategories = [
  { id: 1, name: "Real Exam", category_name: "Real Exam", description: "Main exam category", is_active: true, created_at: "2024-01-01" },
  { id: 2, name: "Daily Quiz", category_name: "Daily Quiz", description: "Daily quiz category", is_active: true, created_at: "2024-01-02" },
  { id: 5, name: "Grade8 Exam", category_name: "grade8-exam", description: "Grade 8 exam category", is_active: true, created_at: "2024-01-05" },
  { id: 6, name: "Grade12 Exam", category_name: "grade12-exam", description: "Grade 12 exam category", is_active: true, created_at: "2024-01-06" },
  { id: 7, name: "Exit Exam", category_name: "exit-exam", description: "Exit exam category", is_active: true, created_at: "2024-01-07" }
];

export async function GET() {
  try {
    return NextResponse.json({
      success: true,
      data: examCategories
    });
  } catch (error) {
    console.error("[GET /exam-categories] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch exam categories" },
      { status: 500 }
    );
  }
}