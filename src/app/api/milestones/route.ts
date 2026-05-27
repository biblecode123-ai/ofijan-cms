import { NextRequest, NextResponse } from "next/server";

const LARAVEL_API_URL = (process.env.LARAVEL_API_URL || "https://ofijan.barakaagroplc.com").replace(/\/api\/?$/, "");
const NODEJS_BACKEND_URL = process.env.NODEJS_BACKEND_URL || "";

const MOCK_MILESTONES = [
  {
    id: 1,
    encoder_id: "21",
    encoder_name: "Encoder One",
    encoder_email: "encoder1@ofijan.com",
    title: "Monthly Question Target",
    description: "Create 50 questions for this month",
    target_type: "questions",
    target_count: 50,
    current_count: 32,
    start_date: "2026-05-01",
    end_date: "2026-05-31",
    status: "active",
    is_achieved: false,
    created_at: "2026-05-01T00:00:00Z",
    updated_at: "2026-05-27T00:00:00Z",
  },
  {
    id: 2,
    encoder_id: "22",
    encoder_name: "Encoder Two",
    encoder_email: "encoder2@ofijan.com",
    title: "Weekly Quiz Creation",
    description: "Prepare 10 quizzes for the week",
    target_type: "quizzes",
    target_count: 10,
    current_count: 10,
    start_date: "2026-05-15",
    end_date: "2026-05-22",
    status: "completed",
    is_achieved: true,
    created_at: "2026-05-15T00:00:00Z",
    updated_at: "2026-05-22T00:00:00Z",
  },
  {
    id: 3,
    encoder_id: "23",
    encoder_name: "Encoder Three",
    encoder_email: "encoder3@ofijan.com",
    title: "Exam Preparation Sprint",
    description: "Create 3 full exams for the upcoming tests",
    target_type: "exams",
    target_count: 3,
    current_count: 3,
    start_date: "2026-05-10",
    end_date: "2026-05-20",
    status: "completed",
    is_achieved: true,
    created_at: "2026-05-10T00:00:00Z",
    updated_at: "2026-05-20T00:00:00Z",
  },
  {
    id: 4,
    encoder_id: "24",
    encoder_name: "Encoder Four",
    encoder_email: "encoder4@ofijan.com",
    title: "Student Onboarding",
    description: "Onboard 100 new students this quarter",
    target_type: "students",
    target_count: 100,
    current_count: 45,
    start_date: "2026-04-01",
    end_date: "2026-06-30",
    status: "active",
    is_achieved: false,
    created_at: "2026-04-01T00:00:00Z",
    updated_at: "2026-05-27T00:00:00Z",
  },
  {
    id: 5,
    encoder_id: "25",
    encoder_name: "Encoder Five",
    encoder_email: "encoder5@ofijan.com",
    title: "Question Bank Expansion",
    description: "Expand the question bank by 200 questions",
    target_type: "questions",
    target_count: 200,
    current_count: 87,
    start_date: "2026-03-01",
    end_date: "2026-06-01",
    status: "active",
    is_achieved: false,
    created_at: "2026-03-01T00:00:00Z",
    updated_at: "2026-05-27T00:00:00Z",
  },
  {
    id: 6,
    encoder_id: "21",
    encoder_name: "Encoder One",
    encoder_email: "encoder1@ofijan.com",
    title: "Missed Monthly Target",
    description: "Target was not met due to low activity",
    target_type: "questions",
    target_count: 30,
    current_count: 12,
    start_date: "2026-04-01",
    end_date: "2026-04-30",
    status: "failed",
    is_achieved: false,
    created_at: "2026-04-01T00:00:00Z",
    updated_at: "2026-05-01T00:00:00Z",
  },
];

async function tryBackend(url: string, options?: RequestInit) {
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(8000),
      ...options,
    });
    if (response.ok) {
      return { ok: true, data: await response.json(), status: response.status };
    }
    return { ok: false, status: response.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

async function GET(request: NextRequest) {
  const queryString = request.nextUrl.search;

  const laravel = await tryBackend(`${LARAVEL_API_URL}/api/milestones${queryString}`);
  if (laravel.ok) {
    return NextResponse.json(laravel.data);
  }

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/milestones${queryString}`);
    if (nodejs.ok) {
      return NextResponse.json(nodejs.data);
    }
  }

  return NextResponse.json({ data: MOCK_MILESTONES, total: MOCK_MILESTONES.length });
}

async function POST(request: NextRequest) {
  const body = await request.text();

  const laravel = await tryBackend(`${LARAVEL_API_URL}/api/milestones`, { method: "POST", body });
  if (laravel.ok) {
    return NextResponse.json(laravel.data, { status: laravel.status });
  }

  for (const ep of ["/admin/milestones", "/milestones/create"]) {
    const result = await tryBackend(`${LARAVEL_API_URL}/api${ep}`, { method: "POST", body });
    if (result.ok) {
      return NextResponse.json(result.data, { status: result.status });
    }
  }

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/milestones`, { method: "POST", body });
    if (nodejs.ok) {
      return NextResponse.json(nodejs.data, { status: nodejs.status });
    }
  }

  return NextResponse.json(
    { error: "All milestone endpoints failed", message: "Unable to create milestone" },
    { status: 502 }
  );
}

export { GET, POST };
