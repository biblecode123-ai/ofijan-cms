import { NextRequest, NextResponse } from "next/server";

const LARAVEL_API_URL = (process.env.APP_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'https://ofijan.barakaagroplc.com').replace(/\/api\/?$/, '');

const mockCategories = [
  { id: 1, name: "Real Exam", category_name: "Real Exam", description: "Main exam category", is_active: true, created_at: "2024-01-01" },
  { id: 2, name: "Daily Quiz", category_name: "Daily Quiz", description: "Daily quiz category", is_active: true, created_at: "2024-01-02" },
  { id: 5, name: "Grade8 Exam", category_name: "grade8-exam", description: "Grade 8 exam category", is_active: true, created_at: "2024-01-05" },
  { id: 6, name: "Grade12 Exam", category_name: "grade12-exam", description: "Grade 12 exam category", is_active: true, created_at: "2024-01-06" },
  { id: 7, name: "Exit Exam", category_name: "exit-exam", description: "Exit exam category", is_active: true, created_at: "2024-01-07" }
];

let examCategories = [...mockCategories];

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
    const categoryIndex = examCategories.findIndex(c => c.id === parseInt(id));
    if (categoryIndex === -1) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    examCategories[categoryIndex] = {
      ...examCategories[categoryIndex],
      ...body,
      name: body.name || body.category_name || examCategories[categoryIndex].name,
      category_name: body.category_name || body.name || examCategories[categoryIndex].category_name
    };

    return NextResponse.json({
      success: true,
      data: examCategories[categoryIndex]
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

    // Fallback to local mock
    const categoryIndex = examCategories.findIndex(c => c.id === parseInt(id));
    if (categoryIndex === -1) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    examCategories.splice(categoryIndex, 1);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE /exam-categories] Error:", error);
    return NextResponse.json({ error: "Failed to delete exam category" }, { status: 500 });
  }
}