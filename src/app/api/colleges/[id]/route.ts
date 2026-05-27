import { NextRequest, NextResponse } from "next/server";
import { MOCK_COLLEGES, LARAVEL_API_URL, NODEJS_BACKEND_URL } from "../mock-data";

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

  const laravel = await tryBackend(`${LARAVEL_API_URL}/api/colleges/${id}`);
  if (laravel.ok) {
    return NextResponse.json(laravel.data);
  }

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/colleges/${id}`);
    if (nodejs.ok) {
      return NextResponse.json(nodejs.data);
    }
  }

  const college = MOCK_COLLEGES.find((c: any) => c.id === Number(id));
  if (!college) {
    return NextResponse.json({ error: "College not found" }, { status: 404 });
  }
  return NextResponse.json(college);
}

async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.text();

  const laravel = await tryBackend(`${LARAVEL_API_URL}/api/colleges/${id}`, { method: "PUT", body });
  if (laravel.ok) {
    return NextResponse.json(laravel.data, { status: laravel.status });
  }

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/colleges/${id}`, { method: "PUT", body });
    if (nodejs.ok) {
      return NextResponse.json(nodejs.data, { status: nodejs.status });
    }
  }

  const index = MOCK_COLLEGES.findIndex((c: any) => c.id === Number(id));
  if (index === -1) {
    return NextResponse.json({ error: "College not found" }, { status: 404 });
  }

  const parsed = JSON.parse(body);
  MOCK_COLLEGES[index] = { ...MOCK_COLLEGES[index], ...parsed };
  return NextResponse.json(MOCK_COLLEGES[index]);
}

async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const laravel = await tryBackend(`${LARAVEL_API_URL}/api/colleges/${id}`, { method: "DELETE" });
  if (laravel.ok) {
    return NextResponse.json(laravel.data, { status: laravel.status });
  }

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/colleges/${id}`, { method: "DELETE" });
    if (nodejs.ok) {
      return NextResponse.json(nodejs.data, { status: nodejs.status });
    }
  }

  const index = MOCK_COLLEGES.findIndex((c: any) => c.id === Number(id));
  if (index === -1) {
    return NextResponse.json({ error: "College not found" }, { status: 404 });
  }

  MOCK_COLLEGES.splice(index, 1);
  return NextResponse.json({ message: "College deleted" });
}

export { GET, PUT, DELETE };
