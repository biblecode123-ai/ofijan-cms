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
    console.error("Referral fraud API request failed:", error);
    return NextResponse.json(
      { success: false, message: "Fraud alerts are temporarily unavailable." },
      { status: 502 }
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
    
    if (status >= 200 && status < 300) {
      return NextResponse.json(
        { success: true, data: data.data ?? data },
        { status }
      );
    }
    return NextResponse.json(
      { success: false, message: data?.message || data?.error || `Backend request failed (${status})` },
      { status }
    );
  } catch (error: any) {
    console.error("Referral fraud action failed:", error);
    return NextResponse.json(
      { success: false, message: "Could not update the fraud alert. Please retry." },
      { status: 502 }
    );
  }
}
