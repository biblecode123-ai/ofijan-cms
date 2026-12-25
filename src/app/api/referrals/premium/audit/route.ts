import { NextRequest, NextResponse } from "next/server";
import { getBackendApiUrl } from "@/lib/backend-url";

async function proxyToBackend(endpoint: string, method: string, authHeader: string | null, body?: string) {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
    "X-Requested-With": "XMLHttpRequest",
  };
  if (authHeader) headers.Authorization = authHeader;
  const response = await fetch(getBackendApiUrl(endpoint), {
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
    const params = new URLSearchParams({
      page: searchParams.get("page") || "1",
      per_page: searchParams.get("per_page") || "20",
    });
    const { status, data } = await proxyToBackend(`/v1/referrals/premium/audit?${params}`, "GET", auth);
    if (status >= 200 && status < 300) {
      return NextResponse.json({
        success: true,
        data: {
          data: data.data ?? [],
          current_page: data.meta?.pagination?.current_page ?? 1,
          per_page: data.meta?.pagination?.per_page ?? 20,
          total: data.meta?.pagination?.total ?? 0,
          last_page: data.meta?.pagination?.total_pages ?? 1,
        },
      }, { status });
    }
    return backendError(status, data, "Unable to load Premium audit records.");
  } catch (error) {
    console.error("Premium audit request failed:", error);
    return backendError(502, null, "Premium audit data is temporarily unavailable.");
  }
}
