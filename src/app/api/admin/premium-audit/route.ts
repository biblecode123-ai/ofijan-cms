import { NextRequest, NextResponse } from "next/server";

const BACKEND = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "https://2019api.ofijan.com").replace(/\/api\/?$/, "");

export async function GET(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  if (!authorization) return NextResponse.json({ success: false, message: "Authentication required" }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") === "summary" ? "summary" : "users";
  searchParams.delete("action");
  const query = searchParams.toString();
  try {
    const response = await fetch(`${BACKEND}/api/v1/admin/premium-audit/${action}${query ? `?${query}` : ""}`, {
      headers: { Accept: "application/json", Authorization: authorization, "X-Requested-With": "XMLHttpRequest" },
      cache: "no-store",
    });
    const data = await response.json().catch(() => ({ success: false, message: "Invalid backend response" }));
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ success: false, message: "Premium audit API is unavailable" }, { status: 502 });
  }
}
