import { NextRequest, NextResponse } from "next/server";

const BACKEND = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "https://2019api.ofijan.com").replace(/\/api\/?$/, "");

async function proxy(request: NextRequest, path: string, method = "GET", body?: string) {
  const authorization = request.headers.get("authorization");
  if (!authorization) return NextResponse.json({ success: false, message: "Authentication required" }, { status: 401 });
  const response = await fetch(`${BACKEND}/api/v1/admin/premium-audit/${path}`, {
    method,
    headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: authorization, "X-Requested-With": "XMLHttpRequest" },
    ...(body ? { body } : {}),
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({ success: false, message: "Invalid backend response" }));
  return NextResponse.json(data, { status: response.status });
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") === "summary" ? "summary" : "users";
  const params = new URLSearchParams(searchParams);
  params.delete("action");
  return proxy(request, `${action}${params.size ? `?${params}` : ""}`);
}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ success: false, message: "Invalid user ID" }, { status: 400 });
  const body = await request.text();
  return proxy(request, `users/${id}/revoke`, "POST", body);
}
