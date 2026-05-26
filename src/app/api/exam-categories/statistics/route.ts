import { NextRequest, NextResponse } from "next/server";

const LARAVEL_API_URL = (process.env.APP_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'https://ofijan.barakaagroplc.com').replace(/\/api\/?$/, '');

async function fetchFromLaravel(endpoint: string) {
  const url = `${LARAVEL_API_URL}/api${endpoint}`;
  const response = await fetch(url, {
    headers: {
      "Accept": "application/json",
      "X-Requested-With": "XMLHttpRequest",
    },
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${endpoint}: ${response.status}`);
  }
  return response.json();
}

export async function GET() {
  try {
    const [categoriesRes, examsRes, questionsRes] = await Promise.allSettled([
      fetchFromLaravel('/exam-categories'),
      fetchFromLaravel('/admin/exams'),
      fetchFromLaravel('/questions')
    ]);

    const categories = categoriesRes.status === 'fulfilled' && (categoriesRes.value as any).data 
      ? (categoriesRes.value as any).data 
      : [];
    const exams = examsRes.status === 'fulfilled' && (examsRes.value as any).data 
      ? (examsRes.value as any).data 
      : [];
    const questions = questionsRes.status === 'fulfilled' && (questionsRes.value as any).data 
      ? (questionsRes.value as any).data 
      : [];

    const activeCategories = categories.filter((c: any) => c.is_active).length;
    const inactiveCategories = categories.filter((c: any) => !c.is_active).length;

    const categoryStats = {
      total_categories: categories.length,
      total_exams: exams.length,
      total_questions: questions.length,
      total_topics: 0,
      active_categories: activeCategories,
      inactive_categories: inactiveCategories
    };

    return NextResponse.json({
      success: true,
      data: categoryStats
    });
  } catch (error: any) {
    console.error("[GET /exam-categories/statistics] Error:", error.message);
    return NextResponse.json(
      { error: "Failed to fetch category statistics", message: error.message },
      { status: 500 }
    );
  }
}