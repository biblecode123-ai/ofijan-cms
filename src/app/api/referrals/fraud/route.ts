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
      per_page: limit,
      ...(status && { status: status === "pending" ? "open" : status === "confirmed" ? "resolved" : status === "dismissed" ? "false_positive" : status }),
      ...(severity && { severity }),
      ...(alert_type && { alert_type }),
    });

    const { status: resStatus, data } = await proxyToBackend(
      `/v1/admin/affiliate/fraud-logs?${queryParams}`,
      "GET",
      auth
    );
    
    if (resStatus >= 200 && resStatus < 300) {
      const rows = Array.isArray(data.data) ? data.data : [];
      const mappedRows = rows.map((item: any) => ({
        ...item,
        alert_type: item.type,
        user_name: item.user?.name || (item.user_id ? `User #${item.user_id}` : "Unknown user"),
        user_email: item.user?.email || "",
        status: item.status === "open" ? "pending" : item.status === "resolved" ? "confirmed" : item.status === "false_positive" ? "dismissed" : item.status,
        action_taken: "none",
        points_adjusted: 0,
        reviewed_by: null,
        reviewed_at: null,
      }));
      return NextResponse.json(
        {
          success: true,
          data: {
            data: mappedRows,
            total: data.meta?.pagination?.total ?? mappedRows.length,
            current_page: data.meta?.pagination?.current_page ?? 1,
            per_page: data.meta?.pagination?.per_page ?? mappedRows.length,
          },
        },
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
    
    const input = JSON.parse(body || "{}");
    const resolution = {
      status: input.status === "dismissed" || input.action === "dismiss" ? "false_positive" : "resolved",
      resolution_notes: typeof input.resolution_notes === "string" && input.resolution_notes.trim()
        ? input.resolution_notes
        : input.action === "dismiss"
          ? "Dismissed as a false positive by an administrator."
          : "Confirmed and resolved by an administrator.",
    };
    const { status, data } = await proxyToBackend(
      `/v1/admin/affiliate/fraud-logs/${id}/resolve`,
      "POST",
      auth,
      JSON.stringify(resolution)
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
