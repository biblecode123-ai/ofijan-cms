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
) {
  const url = `${LARAVEL_API_URL}/api/v1${endpoint}`;
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
    "X-Requested-With": "XMLHttpRequest",
  };
  if (authHeader) headers["Authorization"] = authHeader;

  const res = await fetch(url, { method, headers });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

export async function GET(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const { searchParams } = new URL(request.url);
    const page = searchParams.get("page") || "1";
    const per_page = searchParams.get("per_page") || "20";

    const { status, data } = await proxyToBackend(
      `/referrals/premium/audit?page=${page}&per_page=${per_page}`,
      "GET",
      auth,
    );

    if (status >= 200 && status < 300) {
      // Preserve pagination metadata from BaseController::paginatedResponse
      if (data.meta?.pagination) {
        return NextResponse.json({
          success: true,
          data: {
            data: data.data,
            current_page: data.meta.pagination.current_page,
            per_page: data.meta.pagination.per_page,
            total: data.meta.pagination.total,
            last_page: data.meta.pagination.total_pages,
          },
        }, { status });
      }
      return NextResponse.json(
        { success: true, data: data.data ?? data },
        { status },
      );
    }

    return NextResponse.json({ success: false, data: [] }, { status });
  } catch {
    return NextResponse.json(
      { success: true, data: { data: [], current_page: 1, per_page: 20, total: 0, last_page: 1 } },
      { status: 200 },
    );
  }
}
