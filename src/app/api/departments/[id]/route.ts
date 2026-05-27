import { NextRequest, NextResponse } from "next/server";
import { MOCK_DEPARTMENTS, LARAVEL_API_URL, NODEJS_BACKEND_URL } from "../mock-data";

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

async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const laravel = await tryBackend(`${LARAVEL_API_URL}/api/departments/${id}`);
  if (laravel.ok) {
    return NextResponse.json(laravel.data);
  }

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/departments/${id}`);
    if (nodejs.ok) {
      return NextResponse.json(nodejs.data);
    }
  }

  const dept = MOCK_DEPARTMENTS.find((d: any) => d.id === Number(id));
  if (!dept) {
    return NextResponse.json({ error: "Department not found" }, { status: 404 });
  }
  return NextResponse.json(dept);
}

async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.text();

  const laravel = await tryBackend(`${LARAVEL_API_URL}/api/departments/${id}`, { method: "PUT", body });
  if (laravel.ok) {
    return NextResponse.json(laravel.data, { status: laravel.status });
  }

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/departments/${id}`, { method: "PUT", body });
    if (nodejs.ok) {
      return NextResponse.json(nodejs.data, { status: nodejs.status });
    }
  }

  const index = MOCK_DEPARTMENTS.findIndex((d: any) => d.id === Number(id));
  if (index === -1) {
    return NextResponse.json({ error: "Department not found" }, { status: 404 });
  }

  const parsed = JSON.parse(body);
  if (parsed.college_id) {
    const collegeName = MOCK_DEPARTMENTS.find(d => d.college_id === Number(parsed.college_id))?.college?.name || "Unknown";
    parsed.college = { id: Number(parsed.college_id), name: collegeName };
  }
  MOCK_DEPARTMENTS[index] = { ...MOCK_DEPARTMENTS[index], ...parsed };
  return NextResponse.json(MOCK_DEPARTMENTS[index]);
}

async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const laravel = await tryBackend(`${LARAVEL_API_URL}/api/departments/${id}`, { method: "DELETE" });
  if (laravel.ok) {
    return NextResponse.json(laravel.data, { status: laravel.status });
  }

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/departments/${id}`, { method: "DELETE" });
    if (nodejs.ok) {
      return NextResponse.json(nodejs.data, { status: nodejs.status });
    }
  }

  const index = MOCK_DEPARTMENTS.findIndex((d: any) => d.id === Number(id));
  if (index === -1) {
    return NextResponse.json({ error: "Department not found" }, { status: 404 });
  }

  MOCK_DEPARTMENTS.splice(index, 1);
  return NextResponse.json({ message: "Department deleted" });
}

export { GET, PUT, DELETE };
