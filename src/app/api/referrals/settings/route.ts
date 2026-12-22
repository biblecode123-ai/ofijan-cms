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

function forwardResult(status: number, data: any) {
  if (status >= 200 && status < 300) {
    return NextResponse.json(
      { success: true, data: data.data ?? data },
      { status }
    );
  }
  return NextResponse.json(
    {
      success: false,
      message:
        data?.message ||
        data?.error ||
        `Backend request failed (${status})`,
    },
    { status }
  );
}

export async function GET(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const { status, data } = await proxyToBackend("/referrals/settings", "GET", auth);
    return forwardResult(status, data);
  } catch (error: any) {
    console.error("[referrals/settings] Backend unreachable:", error?.message);
    return NextResponse.json(
      { success: false, message: "Could not reach the settings service." },
      { status: 502 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const body = await request.text();
    const { status, data } = await proxyToBackend("/referrals/settings", "PUT", auth, body);
    return forwardResult(status, data);
  } catch (error: any) {
    console.error("[referrals/settings] Backend unreachable:", error?.message);
    return NextResponse.json(
      { success: false, message: "Could not reach the settings service." },
      { status: 502 }
    );
  }
}
