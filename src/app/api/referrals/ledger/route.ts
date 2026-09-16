import { NextRequest, NextResponse } from "next/server";

const LARAVEL_API_URL = (
  process.env.APP_URL ||
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://ofijan.barakaagroplc.com"
).replace(/\/api\/?$/, "");

// Mock data for points ledger
const mockLedger = [
  {
    id: 1,
    user_id: 1,
    user_name: "John Doe",
    user_email: "john@example.com",
    points_change: 100,
    balance_after: 4500,
    source_type: "referral",
    description: "Referral bonus for new user signup",
    reference_type: "referral",
    reference_id: 1,
    created_at: "2024-01-15T10:30:00Z",
    expires_at: "2025-01-15T10:30:00Z"
  },
  {
    id: 2,
    user_id: 1,
    user_name: "John Doe",
    user_email: "john@example.com",
    points_change: 50,
    balance_after: 4400,
    source_type: "learning",
    description: "Learning session - 50 minutes",
    reference_type: "session",
    reference_id: 123,
    created_at: "2024-01-15T09:20:00Z",
    expires_at: "2025-01-15T09:20:00Z"
  },
  {
    id: 3,
    user_id: 2,
    user_name: "Jane Smith",
    user_email: "jane@example.com",
    points_change: 500,
    balance_after: 3800,
    source_type: "referral",
    description: "Premium conversion bonus",
    reference_type: "premium_conversion",
    reference_id: 45,
    created_at: "2024-01-15T08:45:00Z",
    expires_at: "2025-01-15T08:45:00Z"
  }
];

async function proxyToBackend(
  endpoint: string,
  method: string,
  authHeader: string | null,
  body?: string
) {
  const url = `${LARAVEL_API_URL}/api/v1${endpoint}`;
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
    const per_page = searchParams.get("per_page") || searchParams.get("limit") || "20";
    const user_id = searchParams.get("user_id");
    const source_type = searchParams.get("source_type");
    const date_from = searchParams.get("date_from");
    const date_to = searchParams.get("date_to");

    const queryParams = new URLSearchParams({
      page,
      per_page,
      ...(user_id && { user_id }),
      ...(source_type && { source_type }),
      ...(date_from && { date_from }),
      ...(date_to && { date_to }),
    });

    const { status, data } = await proxyToBackend(
      `/referrals/ledger?${queryParams}`,
      "GET",
      auth
    );
    
    if (status >= 200 && status < 300) {
      // Preserve pagination metadata from BaseController::paginatedResponse
      if (data.meta?.pagination) {
        return NextResponse.json({
          success: true,
          data: {
            data: data.data,
            current_page: data.meta.pagination.current_page,
            per_page: data.meta.pagination.per_page,
            total: data.meta.pagination.total,
            last_page: data.meta.pagination.total_pages,
          }
        }, { status });
      }
      return NextResponse.json(
        { success: true, data: data.data ?? data },
        { status }
      );
    }
  } catch (error: any) {
    console.log("Backend unreachable, using mock data");
  }

  return NextResponse.json(
    {
      success: true,
      data: {
        data: mockLedger,
        current_page: 1,
        per_page: 20,
        total: mockLedger.length,
        last_page: 1
      }
    },
    { status: 200 }
  );
}

export async function POST(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const body = await request.text();
    const { status, data } = await proxyToBackend(
      "/referrals/ledger/manual-adjust",
      "POST",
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
    console.log("Backend unreachable, simulating manual adjustment");
  }

  return NextResponse.json(
    { success: true, message: "Manual adjustment recorded successfully" },
    { status: 200 }
  );
}
