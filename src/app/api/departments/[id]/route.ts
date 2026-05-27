import { NextRequest, NextResponse } from "next/server";

const LARAVEL_API_URL = (process.env.LARAVEL_API_URL || "https://ofijan.barakaagroplc.com").replace(/\/api\/?$/, "");
const NODEJS_BACKEND_URL = process.env.NODEJS_BACKEND_URL || "";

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
  if (laravel.ok) return NextResponse.json(laravel.data);

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/departments/${id}`);
    if (nodejs.ok) return NextResponse.json(nodejs.data);
  }

  return NextResponse.json({ error: "Department not found" }, { status: 404 });
}

async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.text();

  const laravel = await tryBackend(`${LARAVEL_API_URL}/api/departments/${id}`, { method: "PUT", body });
  if (laravel.ok) return NextResponse.json(laravel.data, { status: laravel.status });

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/departments/${id}`, { method: "PUT", body });
    if (nodejs.ok) return NextResponse.json(nodejs.data, { status: nodejs.status });
  }

  return NextResponse.json({ error: "Department update failed on all backends" }, { status: 502 });
}

async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const laravel = await tryBackend(`${LARAVEL_API_URL}/api/departments/${id}`, { method: "DELETE" });
  if (laravel.ok) return NextResponse.json(laravel.data, { status: laravel.status });

  if (NODEJS_BACKEND_URL) {
    const nodejs = await tryBackend(`${NODEJS_BACKEND_URL}/api/departments/${id}`, { method: "DELETE" });
    if (nodejs.ok) return NextResponse.json(nodejs.data, { status: nodejs.status });
  }

  return NextResponse.json({ error: "Department delete failed on all backends" }, { status: 502 });
}

export { GET, PUT, DELETE };
