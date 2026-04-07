import { NextRequest, NextResponse } from "next/server";

const categoryDistribution = [
  {
    id: 1,
    name: "Real Exam",
    category_name: "Real Exam",
    exam_count: 12,
    question_count: 450,
    topic_count: 25,
    status: "active"
  },
  {
    id: 2,
    name: "Daily Quiz",
    category_name: "Daily Quiz",
    exam_count: 8,
    question_count: 120,
    topic_count: 15,
    status: "active"
  },
  {
    id: 3,
    name: "Practice Test",
    category_name: "Practice Test",
    exam_count: 5,
    question_count: 200,
    topic_count: 10,
    status: "active"
  },
  {
    id: 4,
    name: "Mock Exam",
    category_name: "Mock Exam",
    exam_count: 3,
    question_count: 100,
    topic_count: 8,
    status: "inactive"
  }
];

export async function GET() {
  try {
    return NextResponse.json({
      success: true,
      data: categoryDistribution
    });
  } catch (error) {
    console.error("[GET /exam-categories/distribution] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch category distribution" },
      { status: 500 }
    );
  }
}