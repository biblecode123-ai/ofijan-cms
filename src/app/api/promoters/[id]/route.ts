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

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: promoterId } = await params;
  const auth = request.headers.get("authorization");
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "detail";

  try {

    let endpoint = "";
    if (action === "commissions") {
      endpoint = `/admin/affiliate/commissions?promoter_id=${encodeURIComponent(promoterId)}&per_page=50`;
    } else if (action === "withdrawals") {
      endpoint = `/admin/affiliate/withdrawals?promoter_id=${encodeURIComponent(promoterId)}&per_page=50`;
    } else if (action === "attributions") {
      endpoint = `/admin/affiliate/attributions?promoter_id=${encodeURIComponent(promoterId)}&per_page=50`;
    } else {
      endpoint = `/admin/affiliate/promoters/${promoterId}`;
    }

    const { status, data } = await proxyToBackend(endpoint, "GET", auth);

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
    console.error("Promoter detail API request failed:", error);
    return NextResponse.json(
      { success: false, message: "Promoter data is temporarily unavailable. Please try again." },
      { status: 502 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: promoterId } = await params;

  try {
    const auth = request.headers.get("authorization");
    const body = await request.text();
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action") || "";

    let endpoint = "";
    if (action === "approve-application") {
      endpoint = `/admin/affiliate/promoters/${promoterId}/approve-application`;
    } else if (action === "reject-application") {
      endpoint = `/admin/affiliate/promoters/${promoterId}/reject-application`;
    } else if (action === "activate") {
      endpoint = `/admin/affiliate/promoters/${promoterId}/activate`;
    } else if (action === "suspend") {
      endpoint = `/admin/affiliate/promoters/${promoterId}/suspend`;
    } else if (action === "delete") {
      endpoint = `/admin/affiliate/promoters/${promoterId}`;
    } else if (action === "restore") {
      endpoint = `/admin/affiliate/promoters/${promoterId}/restore`;
    } else if (action === "mark-commission-paid") {
      endpoint = `/admin/affiliate/commissions/${promoterId}/mark-paid`;
    } else if (action === "approve-commission") {
      endpoint = `/admin/affiliate/commissions/${promoterId}/approve`;
    } else if (action === "reject-commission") {
      endpoint = `/admin/affiliate/commissions/${promoterId}/reject`;
    } else if (action === "approve-withdrawal") {
      endpoint = `/admin/affiliate/withdrawals/${promoterId}/approve`;
    } else if (action === "reject-withdrawal") {
      endpoint = `/admin/affiliate/withdrawals/${promoterId}/reject`;
    } else if (action === "mark-withdrawal-paid") {
      endpoint = `/admin/affiliate/withdrawals/${promoterId}/mark-paid`;
    } else {
      return NextResponse.json({ success: false, message: "Unknown action" }, { status: 400 });
    }

    const { status, data } = await proxyToBackend(endpoint, action === "delete" ? "DELETE" : "POST", auth, body);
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

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: promoterId } = await params;

  try {
    const auth = request.headers.get("authorization");
    const body = await request.text();
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action") || "update";

    let endpoint = "";
    if (action === "update") {
      endpoint = `/admin/affiliate/promoters/${promoterId}`;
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
