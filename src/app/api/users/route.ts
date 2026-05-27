import { NextRequest, NextResponse } from "next/server";

const MOCK_USERS = [
  { id: 1, name: "Admin User", email: "admin@ofijan.com", role: "admin", created_at: "2024-01-01T00:00:00Z" },
  { id: 2, name: "Teacher 1", email: "teacher1@ofijan.com", role: "teacher", created_at: "2024-01-05T00:00:00Z" },
  { id: 3, name: "Teacher 2", email: "teacher2@ofijan.com", role: "teacher", created_at: "2024-01-10T00:00:00Z" },
  { id: 4, name: "Student 1", email: "student1@email.com", role: "student", created_at: "2024-02-01T00:00:00Z" },
  { id: 5, name: "Student 2", email: "student2@email.com", role: "student", created_at: "2024-02-05T00:00:00Z" },
  { id: 6, name: "Student 3", email: "student3@email.com", role: "student", created_at: "2024-02-10T00:00:00Z" },
  { id: 7, name: "Student 4", email: "student4@email.com", role: "student", created_at: "2024-02-15T00:00:00Z" },
  { id: 8, name: "Student 5", email: "student5@email.com", role: "student", created_at: "2024-02-20T00:00:00Z" },
  { id: 9, name: "Student 6", email: "student6@email.com", role: "student", created_at: "2024-03-01T00:00:00Z" },
  { id: 10, name: "Student 7", email: "student7@email.com", role: "student", created_at: "2024-03-05T00:00:00Z" },
  { id: 11, name: "Student 8", email: "student8@email.com", role: "student", created_at: "2024-03-10T00:00:00Z" },
  { id: 12, name: "Student 9", email: "student9@email.com", role: "student", created_at: "2024-03-15T00:00:00Z" },
  { id: 13, name: "Student 10", email: "student10@email.com", role: "student", created_at: "2024-03-20T00:00:00Z" },
  { id: 14, name: "Student 11", email: "student11@email.com", role: "student", created_at: "2024-04-01T00:00:00Z" },
  { id: 15, name: "Student 12", email: "student12@email.com", role: "student", created_at: "2024-04-05T00:00:00Z" },
  { id: 16, name: "Student 13", email: "student13@email.com", role: "student", created_at: "2024-04-10T00:00:00Z" },
  { id: 17, name: "Student 14", email: "student14@email.com", role: "student", created_at: "2024-04-15T00:00:00Z" },
  { id: 18, name: "Student 15", email: "student15@email.com", role: "student", created_at: "2024-04-20T00:00:00Z" },
  { id: 19, name: "Student 16", email: "student16@email.com", role: "student", created_at: "2024-05-01T00:00:00Z" },
  { id: 20, name: "Student 17", email: "student17@email.com", role: "student", created_at: "2024-05-05T00:00:00Z" },
  { id: 21, name: "Encoder One", email: "encoder1@ofijan.com", role: "encoder", created_at: "2024-01-08T00:00:00Z" },
  { id: 22, name: "Encoder Two", email: "encoder2@ofijan.com", role: "encoder", created_at: "2024-01-12T00:00:00Z" },
  { id: 23, name: "Encoder Three", email: "encoder3@ofijan.com", role: "encoder", created_at: "2024-02-01T00:00:00Z" },
  { id: 24, name: "Encoder Four", email: "encoder4@ofijan.com", role: "encoder", created_at: "2024-02-15T00:00:00Z" },
  { id: 25, name: "Encoder Five", email: "encoder5@ofijan.com", role: "encoder", created_at: "2024-03-01T00:00:00Z" },
];

const LARAVEL_API_URL = process.env.LARAVEL_API_URL || "https://ofijan.barakaagroplc.com";

async function GET(request: NextRequest) {
  const queryString = request.nextUrl.search;
  const url = `${LARAVEL_API_URL}/api/users${queryString}`;

  // Try the real Laravel backend first
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
      signal: AbortSignal.timeout(8000),
    });

    if (response.ok) {
      const data = await response.json();
      return NextResponse.json(data);
    }
  } catch {
    // Backend unreachable — fall through to mock data
  }

  // Return mock users with proper pagination structure
  const mockData = {
    data: MOCK_USERS,
    total: MOCK_USERS.length,
    per_page: 500,
    current_page: 1,
    last_page: 1,
  };

  return NextResponse.json(mockData);
}

async function POST(request: NextRequest) {
  const body = await request.text();
  const url = `${LARAVEL_API_URL}/api/users`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
      body,
      signal: AbortSignal.timeout(8000),
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json(
      { error: "Backend unreachable", message: "User creation failed" },
      { status: 502 }
    );
  }
}

export { GET, POST };
