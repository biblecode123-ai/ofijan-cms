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

async function forward(request: NextRequest, method: string) {
  try {
    const auth = request.headers.get("authorization");
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const type = searchParams.get("type");
    const endpoint = method === "GET"
      ? `/referrals/rewards?${new URLSearchParams({ ...(type ? { type } : {}), ...(searchParams.get("page") ? { page: searchParams.get("page")! } : {}), ...(searchParams.get("limit") ? { limit: searchParams.get("limit")! } : {}) })}`
      : id ? `/referrals/rewards/${encodeURIComponent(id)}` : "/referrals/rewards";
    const body = method === "GET" || method === "DELETE" ? undefined : await request.text();
    const { status, data } = await proxyToBackend(endpoint, method, auth, body);
    if (status >= 200 && status < 300) {
      return NextResponse.json({ success: true, data: data.data ?? data }, { status });
    }
    return backendError(status, data, "Reward management is not available from the backend.");
  } catch (error) {
    console.error("Referral reward request failed:", error);
    return backendError(502, null, "The reward service is temporarily unavailable.");
  }
}
export async function GET(request: NextRequest) { return forward(request, "GET"); }
export async function POST(request: NextRequest) { return forward(request, "POST"); }
export async function PUT(request: NextRequest) { return forward(request, "PUT"); }
export async function DELETE(request: NextRequest) { return forward(request, "DELETE"); }
