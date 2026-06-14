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

export async function GET(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const { searchParams } = new URL(request.url);
    const page = searchParams.get("page") || "1";
    const limit = searchParams.get("limit") || "20";
    const status = searchParams.get("status");
    const severity = searchParams.get("severity");
    const alert_type = searchParams.get("alert_type");

    const queryParams = new URLSearchParams({
      page,
      limit,
      ...(status && { status }),
      ...(severity && { severity }),
      ...(alert_type && { alert_type }),
    });

    const { status: resStatus, data } = await proxyToBackend(
      `/referrals/fraud?${queryParams}`,
      "GET",
      auth
    );
    return NextResponse.json(
      { success: resStatus < 300, data: data.data ?? data },
      { status: resStatus }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: "Backend unreachable", data: { data: [], total: 0 } },
      { status: 503 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const body = await request.text();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    
    const { status, data } = await proxyToBackend(
      `/referrals/fraud/${id}`,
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
