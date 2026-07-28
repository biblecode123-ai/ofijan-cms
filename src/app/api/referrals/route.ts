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
  const url = `${LARAVEL_API_URL}/api/v1${endpoint}`;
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

export async function GET(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const { searchParams } = new URL(request.url);
    const endpoint = searchParams.get("endpoint") || "/referrals";
    
    const { status, data } = await proxyToBackend(
      endpoint,
      "GET",
      auth
    );
    
    return NextResponse.json(
      { success: status < 300, data: data.data ?? data },
      { status }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: "Backend unreachable", data: [] },
      { status: 503 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const body = await request.text();
    const { searchParams } = new URL(request.url);
    const endpoint = searchParams.get("endpoint") || "/referrals";
    
    const { status, data } = await proxyToBackend(
      endpoint,
      "POST",
      auth,
      body
    );
    
    return NextResponse.json(
      { success: status < 300, data: data.data ?? data },
      { status }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: "Backend unreachable" },
      { status: 503 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const body = await request.text();
    const { searchParams } = new URL(request.url);
    const endpoint = searchParams.get("endpoint") || "/referrals";
    
    const { status, data } = await proxyToBackend(
      endpoint,
      "PUT",
      auth,
      body
    );
    
    return NextResponse.json(
      { success: status < 300, data: data.data ?? data },
      { status }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: "Backend unreachable" },
      { status: 503 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const { searchParams } = new URL(request.url);
    const endpoint = searchParams.get("endpoint") || "/referrals";
    
    const { status, data } = await proxyToBackend(
      endpoint,
      "DELETE",
      auth
    );
    
    return NextResponse.json(
      { success: status < 300, data: data.data ?? data },
      { status }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: "Backend unreachable" },
      { status: 503 }
    );
  }
}
