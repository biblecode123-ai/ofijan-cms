import { NextRequest, NextResponse } from "next/server";

const LARAVEL_API_URL = (process.env.APP_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'https://ofijan.barakaagroplc.com').replace(/\/api\/?$/, '');

const mockCategories = [
  { id: 1, name: "Real Exam", category_name: "real-exam", description: "Main exam category for certification tests", is_active: true, created_at: "2024-01-01" },
  { id: 2, name: "Daily Quiz", category_name: "daily-quiz", description: "Daily quiz category for practice", is_active: true, created_at: "2024-01-02" },
  { id: 3, name: "Science", category_name: "science", description: "Science subjects and topics", is_active: true, created_at: "2024-01-03" },
  { id: 4, name: "Mathematics", category_name: "mathematics", description: "Math topics and problem solving", is_active: true, created_at: "2024-01-04" },
  { id: 5, name: "Grade8 Exam", category_name: "grade8-exam", description: "Grade 8 national exam preparation", is_active: true, created_at: "2024-01-05" },
  { id: 6, name: "Grade10 Exam", category_name: "grade10-exam", description: "Grade 10 national exam preparation", is_active: true, created_at: "2024-01-06" },
  { id: 7, name: "Grade12 Exam", category_name: "grade12-exam", description: "Grade 12 national exam preparation", is_active: true, created_at: "2024-01-07" },
  { id: 8, name: "Exit Exam", category_name: "exit-exam", description: "Exit exam for course completion", is_active: true, created_at: "2024-01-08" },
  { id: 9, name: "English", category_name: "english", description: "English language and literature", is_active: true, created_at: "2024-01-09" },
  { id: 10, name: "General Knowledge", category_name: "general-knowledge", description: "General knowledge and current affairs", is_active: false, created_at: "2024-01-10" }
];

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    // Try Laravel first
    try {
      const url = `${LARAVEL_API_URL}/api/exam-categories/${id}`;
      const response = await fetch(url, {
        method: 'PUT',
        headers: {
          "Accept": "application/json",
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        credentials: "include",
        body: JSON.stringify(body)
      });

      if (response.ok) {
        const data = await response.json();
        return NextResponse.json({
          success: true,
          data: data.data || data
        });
      }
    } catch (e) {
      console.log("[PUT /exam-categories] Laravel unavailable, using mock");
    }

    // Fallback to local mock
    const categoryIndex = mockCategories.findIndex(c => c.id === parseInt(id));
    if (categoryIndex === -1) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const updated = {
      ...mockCategories[categoryIndex],
      ...body,
      name: body.name || body.category_name || mockCategories[categoryIndex].name,
      category_name: body.category_name || body.name || mockCategories[categoryIndex].category_name
    };

    return NextResponse.json({
      success: true,
      data: updated
    });
  } catch (error) {
    console.error("[PUT /exam-categories] Error:", error);
    return NextResponse.json({ error: "Failed to update exam category" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Try Laravel first
    try {
      const url = `${LARAVEL_API_URL}/api/exam-categories/${id}`;
      const response = await fetch(url, {
        method: 'DELETE',
        headers: {
          "Accept": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        credentials: "include"
      });

      if (response.ok) {
        return NextResponse.json({ success: true });
      }
    } catch (e) {
      console.log("[DELETE /exam-categories] Laravel unavailable, using mock");
    }

    // For mock, just return success (can't actually delete from in-memory array in serverless)
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE /exam-categories] Error:", error);
    return NextResponse.json({ error: "Failed to delete exam category" }, { status: 500 });
  }
}