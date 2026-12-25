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
  authHeader: string | null
) {
  const url = `${LARAVEL_API_URL}/api/v1${endpoint}`;
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
    "X-Requested-With": "XMLHttpRequest",
  };
  if (authHeader) headers.Authorization = authHeader;

  const res = await fetch(url, {
    method,
    headers,
    cache: "no-store",
  });

  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

export async function GET(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const { status, data } = await proxyToBackend(
      "/referrals/overview",
      "GET",
      auth
    );

    if (status >= 200 && status < 300) {
      return NextResponse.json(
        { success: true, data: data.data ?? data },
        { status, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message:
          typeof data.message === "string"
            ? data.message
            : "Unable to load referral analytics from the backend.",
      },
      {
        status,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("Referral overview backend request failed:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          "Referral analytics are temporarily unavailable. Please try again.",
      },
      {
        status: 502,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
