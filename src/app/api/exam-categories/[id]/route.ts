import { NextRequest, NextResponse } from "next/server";

const LARAVEL_API_URL = (
  process.env.APP_URL ||
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://ofijan.barakaagroplc.com"
).replace(/\/api\/?$/, "");

async function proxyToBackend(
  endpoint: string,
  method: string,
  authHeader: string | null,
  body?: string
) {
  const url = `${LARAVEL_API_URL}/api${endpoint}`;
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
    "X-Requested-With": "XMLHttpRequest",
  };
  if (authHeader) headers["Authorization"] = authHeader;

  const res = await fetch(url, {
    method,
    headers,
    ...(body ? { body } : {}),
  });

  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = request.headers.get("authorization");
    const { status, data } = await proxyToBackend(`/exam-categories/${id}`, "GET", auth);
    return NextResponse.json({ success: status < 300, data: data.data ?? data }, { status });
  } catch {
    return NextResponse.json({ success: false, message: "Backend unreachable" }, { status: 503 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = request.headers.get("authorization");
    const body = await request.text();
    const { status, data } = await proxyToBackend(`/exam-categories/${id}`, "PUT", auth, body);
    return NextResponse.json({ success: status < 300, data: data.data ?? data }, { status });
  } catch {
    return NextResponse.json({ success: false, message: "Backend unreachable" }, { status: 503 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = request.headers.get("authorization");
    const { status, data } = await proxyToBackend(`/exam-categories/${id}`, "DELETE", auth);
    return NextResponse.json({ success: status < 300, data: data.data ?? data }, { status });
  } catch {
    return NextResponse.json({ success: false, message: "Backend unreachable" }, { status: 503 });
  }
}