import { NextRequest, NextResponse } from "next/server";

const LARAVEL_API_URL = (
  process.env.APP_URL ||
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://ofijan.barakaagroplc.com"
).replace(/\/api\/?$/, "");

// Mock data for referral management
const mockReferrals = [
  {
    id: 1,
    referrer_id: 1,
    referrer_name: "John Doe",
    referrer_email: "john@example.com",
    referred_user_id: 2,
    referred_name: "Jane Smith",
    referred_email: "jane@example.com",
    referral_code: "REF123456",
    status: "completed",
    points_awarded: 100,
    completed_at: "2024-01-15T10:30:00Z",
    created_at: "2024-01-10T08:00:00Z"
  },
  {
    id: 2,
    referrer_id: 1,
    referrer_name: "John Doe",
    referrer_email: "john@example.com",
    referred_user_id: 3,
    referred_name: "Bob Johnson",
    referred_email: "bob@example.com",
    referral_code: "REF123457",
    status: "pending",
    points_awarded: 0,
    completed_at: null,
    created_at: "2024-01-14T15:20:00Z"
  },
  {
    id: 3,
    referrer_id: 2,
    referrer_name: "Jane Smith",
    referrer_email: "jane@example.com",
    referred_user_id: 4,
    referred_name: "Alice Williams",
    referred_email: "alice@example.com",
    referral_code: "REF123458",
    status: "completed",
    points_awarded: 100,
    completed_at: "2024-01-13T12:45:00Z",
    created_at: "2024-01-08T09:30:00Z"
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

    const queryParams = new URLSearchParams({
      page,
      limit,
      ...(status && { status }),
    });

    const { status: resStatus, data } = await proxyToBackend(
      `/referrals/management?${queryParams}`,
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

  let filteredData = mockReferrals;
  const status = new URL(request.url).searchParams.get("status");
  if (status) {
    filteredData = mockReferrals.filter(r => r.status === status);
  }

  return NextResponse.json(
    {
      success: true,
      data: {
        data: filteredData,
        current_page: parseInt(new URL(request.url).searchParams.get("page") || "1"),
        per_page: parseInt(new URL(request.url).searchParams.get("limit") || "20"),
        total: filteredData.length,
        last_page: Math.ceil(filteredData.length / parseInt(new URL(request.url).searchParams.get("limit") || "20"))
      }
    },
    { status: 200 }
  );
}
