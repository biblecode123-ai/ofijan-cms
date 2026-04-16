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

let examCategories = [...mockCategories];

async function fetchFromLaravel(endpoint: string, authHeader?: string | null) {
  const url = `${LARAVEL_API_URL}/api${endpoint}`;
  const headers: Record<string, string> = {
    "Accept": "application/json",
    "X-Requested-With": "XMLHttpRequest",
  };
  
  // Forward Authorization header if present
  if (authHeader) {
    headers["Authorization"] = authHeader;
  }
  
  const response = await fetch(url, {
    headers,
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${endpoint}: ${response.status}`);
  }
  return response.json();
}

export async function GET(request: NextRequest) {
  try {
    // Get Authorization header from incoming request
    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
    const data = await fetchFromLaravel('/exam-categories', authHeader);
    const categories = data.data || data;
    return NextResponse.json({
      success: true,
      data: categories
    });
  } catch (error) {
    // Only log in development to reduce noise
    if (process.env.NODE_ENV === 'development') {
      console.log("[exam-categories] Backend returned 500, using fallback mock data");
    }
    return NextResponse.json({
      success: true,
      data: examCategories
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Validate required fields
    if (!body.name && !body.category_name) {
      return NextResponse.json(
        { error: "Category name is required" },
        { status: 400 }
      );
    }

    // Try to create in Laravel backend
    try {
      const url = `${LARAVEL_API_URL}/api/exam-categories`;
      
      // Get Authorization header from incoming request
      const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
      
      const headers: Record<string, string> = {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      };
      
      // Forward Authorization header if present
      if (authHeader) {
        headers["Authorization"] = authHeader;
      }
      
      const response = await fetch(url, {
        method: 'POST',
        headers,
        credentials: "include",
        body: JSON.stringify(body)
      });

      if (response.ok) {
        const data = await response.json();
        return NextResponse.json({
          success: true,
          data: data.data || data
        }, { status: 201 });
      }
    } catch (e) {
      console.log("[POST /exam-categories] Laravel unavailable, using mock:", e);
    }

    // Fallback to local mock
    const maxId = Math.max(...examCategories.map(c => c.id), 0);
    const newCategory = {
      id: maxId + 1,
      name: body.name || body.category_name,
      category_name: body.category_name || body.name,
      description: body.description || "",
      is_active: body.is_active ?? true,
      created_at: new Date().toISOString().split('T')[0]
    };

    examCategories.push(newCategory);

    return NextResponse.json({
      success: true,
      data: newCategory
    }, { status: 201 });
  } catch (error) {
    console.error("[POST /exam-categories] Error:", error);
    return NextResponse.json(
      { error: "Failed to create exam category" },
      { status: 500 }
    );
  }
}