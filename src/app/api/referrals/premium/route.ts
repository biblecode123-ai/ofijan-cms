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
    for (const key of ["page", "per_page", "is_premium", "subscription_type"]) {
      const value = searchParams.get(key) || (key === "per_page" ? searchParams.get("limit") : null);
      if (value) params.set(key, value);
    }
    const { status, data } = await proxyToBackend(`/v1/referrals/premium?${params}`, "GET", auth);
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
    return backendError(status, data, "Unable to load Premium users.");
  } catch (error) {
    console.error("Referral Premium list failed:", error);
    return backendError(502, null, "Premium referral data is temporarily unavailable.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const body = await request.text();
    const { status, data } = await proxyToBackend("/v1/referrals/premium/assign", "POST", auth, body);
    if (status >= 200 && status < 300) {
      return NextResponse.json({ success: true, data: data.data ?? data }, { status });
    }
    return backendError(status, data, "Premium assignment is not available from the backend.");
  } catch (error) {
    console.error("Premium assignment failed:", error);
    return backendError(502, null, "Could not reach the Premium service.");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const body = await request.text();
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return backendError(400, null, "A user ID is required.");
    const { status, data } = await proxyToBackend(`/v1/referrals/premium/${encodeURIComponent(id)}`, "PUT", auth, body);
    if (status >= 200 && status < 300) {
      return NextResponse.json({ success: true, data: data.data ?? data }, { status });
    }
    return backendError(status, data, "Premium updates are not available from the backend.");
  } catch (error) {
    console.error("Premium update failed:", error);
    return backendError(502, null, "Could not reach the Premium service.");
  }
}
