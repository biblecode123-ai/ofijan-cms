import { NextRequest, NextResponse } from "next/server";

const examCategories = [
  { id: 1, name: "Real Exam", category_name: "Real Exam", description: "Main exam category", is_active: true, created_at: "2024-01-01" },
  { id: 2, name: "Daily Quiz", category_name: "Daily Quiz", description: "Daily quiz category", is_active: true, created_at: "2024-01-02" },
  { id: 3, name: "Practice Test", category_name: "Practice Test", description: "Practice test category", is_active: true, created_at: "2024-01-03" },
  { id: 4, name: "Mock Exam", category_name: "Mock Exam", description: "Mock exam category", is_active: false, created_at: "2024-01-04" }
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