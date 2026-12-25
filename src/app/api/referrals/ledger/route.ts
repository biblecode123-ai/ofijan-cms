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
    const params = new URLSearchParams();
    for (const key of ["page", "per_page", "user_id", "source_type", "date_from", "date_to"]) {
      const value = searchParams.get(key) || (key === "per_page" ? searchParams.get("limit") : null);
      if (value) params.set(key, value);
    }
    const { status, data } = await proxyToBackend(`/v1/referrals/ledger?${params}`, "GET", auth);
    if (status >= 200 && status < 300) {
      if (data.meta?.pagination) {
        return NextResponse.json({
          success: true,
          data: {
            data: data.data ?? [],
            current_page: data.meta.pagination.current_page,
            per_page: data.meta.pagination.per_page,
            total: data.meta.pagination.total,
            last_page: data.meta.pagination.total_pages,
          },
        }, { status });
      }
      return NextResponse.json({ success: true, data: data.data ?? data }, { status });
    }
    return backendError(status, data, "Unable to load the points ledger.");
  } catch (error) {
    console.error("Referral ledger request failed:", error);
    return backendError(502, null, "The points ledger is temporarily unavailable.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const body = await request.text();
    const { status, data } = await proxyToBackend("/v1/referrals/ledger/manual-adjust", "POST", auth, body);
    if (status >= 200 && status < 300) {
      return NextResponse.json({ success: true, data: data.data ?? data }, { status });
    }
    return backendError(status, data, "Manual point adjustments are not available from the backend.");
  } catch (error) {
    console.error("Manual referral adjustment failed:", error);
    return backendError(502, null, "Could not reach the points ledger service.");
  }
}
