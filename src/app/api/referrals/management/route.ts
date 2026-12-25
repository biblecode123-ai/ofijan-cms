import { NextRequest, NextResponse } from "next/server";
import { getBackendApiUrl } from "@/lib/backend-url";

async function proxyToBackend(
  endpoint: string,
  method: string,
  authHeader: string | null,
  body?: string
) {
  const url = getBackendApiUrl(endpoint);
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

    const queryParams = new URLSearchParams({
      page,
      limit,
      ...(status && { status }),
    });

    const { status: resStatus, data } = await proxyToBackend(
      `/referrals/management?${queryParams}`,
      "GET",
      auth
    );
    
    if (resStatus >= 200 && resStatus < 300) {
      return NextResponse.json(
        { success: true, data: data.data ?? data },
        { status: resStatus }
      );
    }
    return NextResponse.json(
      { success: false, message: data?.message || data?.error || `Backend request failed (${resStatus})` },
      { status: resStatus }
    );
  } catch (error: any) {
    console.error("Referral management API request failed:", error);
    return NextResponse.json(
      { success: false, message: "Referral management data is temporarily unavailable." },
      { status: 502 }
    );
  }
}
