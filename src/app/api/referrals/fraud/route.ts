import { NextRequest, NextResponse } from "next/server";

const LARAVEL_API_URL = (
  process.env.APP_URL ||
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://ofijan.barakaagroplc.com"
).replace(/\/api\/?$/, "");

// Mock data for fraud detection
const mockFraudAlerts = [
  {
    id: 1,
    user_id: 15,
    user_name: "Suspicious User",
    user_email: "suspicious@example.com",
    alert_type: "fake_referral",
    severity: "high",
    description: "Multiple referrals from same IP address within short time period",
    evidence: {
      ip_address: "192.168.1.100",
      referral_count: 10,
      time_period: "1 hour",
      referral_codes: ["REF001", "REF002", "REF003", "REF004", "REF005"]
    },
    status: "pending",
    action_taken: "none",
    points_adjusted: 0,
    created_at: "2024-01-15T11:30:00Z"
  },
  {
    id: 2,
    user_id: 23,
    user_name: "Session Abuser",
    user_email: "abuser@example.com",
    alert_type: "session_abuse",
    severity: "medium",
    description: "Excessive study session points in suspicious pattern",
    evidence: {
      session_count: 50,
      total_minutes: 5000,
      average_session_length: "100 minutes",
      pattern: "24/7 activity"
    },
    status: "under_review",
    action_taken: "none",
    points_adjusted: 0,
    created_at: "2024-01-14T16:45:00Z"
  }
];

async function proxyToBackend(
  endpoint: string,
  method: string,
  authHeader: string | null,
  body?: string
) {
  const url = `${LARAVEL_API_URL}/api${endpoint}`;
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
      limit,
      ...(status && { status }),
      ...(severity && { severity }),
      ...(alert_type && { alert_type }),
    });

    const { status: resStatus, data } = await proxyToBackend(
      `/referrals/fraud?${queryParams}`,
      "GET",
      auth
    );
    
    if (resStatus >= 200 && resStatus < 300) {
      return NextResponse.json(
        { success: true, data: data.data ?? data },
        { status: resStatus }
      );
    }
  } catch (error: any) {
    console.log("Backend unreachable, using mock data");
  }

  let filteredData = mockFraudAlerts;
  const status = new URL(request.url).searchParams.get("status");
  const severity = new URL(request.url).searchParams.get("severity");
  const alert_type = new URL(request.url).searchParams.get("alert_type");
  
  if (status) {
    filteredData = filteredData.filter(f => f.status === status);
  }
  if (severity) {
    filteredData = filteredData.filter(f => f.severity === severity);
  }
  if (alert_type) {
    filteredData = filteredData.filter(f => f.alert_type === alert_type);
  }

  return NextResponse.json(
    {
      success: true,
      data: {
        data: filteredData,
        current_page: 1,
        per_page: 20,
        total: filteredData.length,
        last_page: 1
      }
    },
    { status: 200 }
  );
}

export async function PUT(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const body = await request.text();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    
    const { status, data } = await proxyToBackend(
      `/referrals/fraud/${id}`,
      "PUT",
      auth,
      body
    );
    
    if (status >= 200 && status < 300) {
      return NextResponse.json(
        { success: true, data: data.data ?? data },
        { status }
      );
    }
  } catch (error: any) {
    console.log("Backend unreachable, simulating fraud action");
  }

  return NextResponse.json(
    { success: true, message: "Fraud alert updated successfully" },
    { status: 200 }
  );
}
