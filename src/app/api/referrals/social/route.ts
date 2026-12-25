import { NextRequest, NextResponse } from "next/server";
import { getBackendApiUrl } from "@/lib/backend-url";

async function proxyToBackend(endpoint: string, method: string, authHeader: string | null, body?: string) {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
    "X-Requested-With": "XMLHttpRequest",
  };
  if (authHeader) headers.Authorization = authHeader;
  const response = await fetch(getBackendApiUrl(`/v1${endpoint}`), {
    method,
    headers,
    ...(body ? { body } : {}),
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
}

function backendError(status: number, data: any, fallback: string) {
  return NextResponse.json(
    { success: false, message: data?.message || data?.error || fallback },
    { status: status >= 400 && status <= 599 ? status : 502 }
  );
}

export async function GET(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const { searchParams } = new URL(request.url);
    const params = new URLSearchParams();
    for (const key of ["page", "limit", "type", "platform"]) {
      const value = searchParams.get(key);
      if (value) params.set(key, value);
    }
    const { status, data } = await proxyToBackend(`/referrals/social?${params}`, "GET", auth);
    if (status >= 200 && status < 300) {
      return NextResponse.json({ success: true, data: data.data ?? data }, { status });
    }
    return backendError(status, data, "Social referral reporting is not available from the backend.");
  } catch (error) {
    console.error("Social referral report failed:", error);
    return backendError(502, null, "Social referral data is temporarily unavailable.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const body = await request.text();
    const { status, data } = await proxyToBackend("/referrals/social/verify", "POST", auth, body);
    if (status >= 200 && status < 300) {
      return NextResponse.json({ success: true, data: data.data ?? data }, { status });
    }
    return backendError(status, data, "Social verification is not available from the backend.");
  } catch (error) {
    console.error("Social referral verification failed:", error);
    return backendError(502, null, "Could not reach the social verification service.");
  }
}
