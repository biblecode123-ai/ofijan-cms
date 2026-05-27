import { NextRequest, NextResponse } from "next/server";
import { MOCK_COLLEGES, LARAVEL_API_URL, NODEJS_BACKEND_URL } from "./mock-data";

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

  const laravel = await tryBackend(`${LARAVEL_API_URL}/api/colleges${queryString}`);
  if (laravel.ok) {
    return NextResponse.json(laravel.data);
  }

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/colleges${queryString}`);
    if (nodejs.ok) {
      return NextResponse.json(nodejs.data);
    }
  }

  return NextResponse.json({ data: MOCK_COLLEGES, total: MOCK_COLLEGES.length });
}

async function POST(request: NextRequest) {
  const body = await request.text();

  const laravel = await tryBackend(`${LARAVEL_API_URL}/api/colleges`, { method: "POST", body });
  if (laravel.ok) {
    return NextResponse.json(laravel.data, { status: laravel.status });
  }

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/colleges`, { method: "POST", body });
    if (nodejs.ok) {
      return NextResponse.json(nodejs.data, { status: nodejs.status });
    }
  }

  const parsed = JSON.parse(body);
  const nextId = MOCK_COLLEGES.length > 0 ? Math.max(...MOCK_COLLEGES.map(c => c.id)) + 1 : 1;
  const created = { id: nextId, ...parsed, departments_count: 0, created_at: new Date().toISOString() };
  MOCK_COLLEGES.push(created);
  return NextResponse.json(created, { status: 201 });
}

export { GET, POST };
