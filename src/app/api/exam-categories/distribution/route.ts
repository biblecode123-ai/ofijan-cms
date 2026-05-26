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

    const categoryDistribution = categories.map((cat: any) => {
      const categoryExams = exams.filter((exam: any) => 
        exam.category_id === cat.id || exam.category?.id === cat.id
      );
      const examIds = categoryExams.map((e: any) => e.id);
      const categoryQuestions = questions.filter((q: any) => 
        examIds.includes(q.exam_id)
      );

      return {
        id: cat.id,
        name: cat.name,
        category_name: cat.category_name || cat.name,
        exam_count: categoryExams.length,
        question_count: categoryQuestions.length,
        topic_count: 0,
        status: cat.is_active ? "active" : "inactive",
        exams: categoryExams.slice(0, 5).map((e: any) => ({
          id: e.id,
          title: e.exam_title || e.title,
          question_count: questions.filter((q: any) => q.exam_id === e.id).length
        }))
      };
    });

    return NextResponse.json({
      success: true,
      data: categoryDistribution
    });
  } catch (error: any) {
    console.error("[GET /exam-categories/distribution] Error:", error.message);
    return NextResponse.json(
      { error: "Failed to fetch category distribution", message: error.message },
      { status: 500 }
    );
  }
}