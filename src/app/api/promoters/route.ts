import { NextRequest, NextResponse } from "next/server";
import { getBackendApiUrl } from "@/lib/backend-url";

async function proxyToBackend(
  endpoint: string,
  method: string,
  authHeader: string | null,
  body?: string
) {
  const url = getBackendApiUrl(`/v1${endpoint}`);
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
  const auth = request.headers.get("authorization");
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "list";
  const tab = searchParams.get("tab") || "";

  try {

    let endpoint = "";
    if (action === "analytics") {
      endpoint = "/admin/affiliate/analytics";
    } else if (action === "commissions") {
      endpoint = "/admin/affiliate/commissions";
      const status = searchParams.get("status");
      const type = searchParams.get("type");
      const promoterId = searchParams.get("promoter_id");
      const params = new URLSearchParams();
      if (status) params.append("status", status);
      if (type) params.append("type", type);
      if (promoterId) params.append("promoter_id", promoterId);
      const qs = params.toString();
      if (qs) endpoint += `?${qs}`;
    } else if (action === "withdrawals") {
      endpoint = "/admin/affiliate/withdrawals";
      const status = searchParams.get("status");
      const params = new URLSearchParams();
      if (status) params.append("status", status);
      const qs = params.toString();
      if (qs) endpoint += `?${qs}`;
    } else {
      // List promoters
      endpoint = "/admin/affiliate/promoters";
      const status = searchParams.get("status");
      const q = searchParams.get("q");
      const page = searchParams.get("page");
      const perPage = searchParams.get("per_page");
      const params = new URLSearchParams();
      if (status) params.append("status", status);
      if (q) params.append("q", q);
      if (page) params.append("page", page);
      if (perPage) params.append("per_page", perPage);
      const qs = params.toString();
      if (qs) endpoint += `?${qs}`;
    }

    const { status, data } = await proxyToBackend(endpoint, "GET", auth);

    if (status >= 200 && status < 300) {
      return NextResponse.json(
        { success: true, data: data.data ?? data },
        { status }
      );
    }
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
    console.error("Promoter API request failed:", error);
    return NextResponse.json(
      { success: false, message: "Promoter data is temporarily unavailable. Please try again." },
      { status: 502 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const body = await request.text();
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action") || "";

    let endpoint = "";
    if (action === "bonus-commission") {
      endpoint = "/admin/affiliate/commissions/bonus";
    } else if (action === "apply") {
      // Promoter registration application
      endpoint = "/affiliate/apply";
    } else {
      return NextResponse.json({ success: false, message: "Unknown action" }, { status: 400 });
    }

    const { status, data } = await proxyToBackend(endpoint, "POST", auth, body);
    return NextResponse.json(
      { success: status < 300, data: data.data ?? data },
      { status }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: "Backend unreachable" },
      { status: 503 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const body = await request.text();
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action") || "";

    let endpoint = "";
    if (action === "settings") {
      endpoint = "/admin/affiliate/settings";
    } else {
      return NextResponse.json({ success: false, message: "Unknown action" }, { status: 400 });
    }

    const { status, data } = await proxyToBackend(endpoint, "PUT", auth, body);
    return NextResponse.json(
      { success: status < 300, data: data.data ?? data },
      { status }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: "Backend unreachable" },
      { status: 503 }
    );
  }
}
