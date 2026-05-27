import { NextRequest, NextResponse } from "next/server";
import { MOCK_DEPARTMENTS, LARAVEL_API_URL, NODEJS_BACKEND_URL } from "./mock-data";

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

  const laravel = await tryBackend(`${LARAVEL_API_URL}/api/departments${queryString}`);
  if (laravel.ok) {
    return NextResponse.json(laravel.data);
  }

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/departments${queryString}`);
    if (nodejs.ok) {
      return NextResponse.json(nodejs.data);
    }
  }

  return NextResponse.json({ data: MOCK_DEPARTMENTS, total: MOCK_DEPARTMENTS.length });
}

async function POST(request: NextRequest) {
  const body = await request.text();

  const laravel = await tryBackend(`${LARAVEL_API_URL}/api/departments`, { method: "POST", body });
  if (laravel.ok) {
    return NextResponse.json(laravel.data, { status: laravel.status });
  }

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/departments`, { method: "POST", body });
    if (nodejs.ok) {
      return NextResponse.json(nodejs.data, { status: nodejs.status });
    }
  }

  const parsed = JSON.parse(body);
  const nextId = MOCK_DEPARTMENTS.length > 0 ? Math.max(...MOCK_DEPARTMENTS.map(d => d.id)) + 1 : 1;
  const collegeName = parsed.college_id ? (MOCK_DEPARTMENTS.find(d => d.college_id === Number(parsed.college_id))?.college?.name || "Unknown") : "Unknown";
  const created = {
    id: nextId,
    ...parsed,
    college: { id: Number(parsed.college_id), name: collegeName },
    exams_count: 0,
    created_at: new Date().toISOString(),
  };
  MOCK_DEPARTMENTS.push(created);
  return NextResponse.json(created, { status: 201 });
}

export { GET, POST };
