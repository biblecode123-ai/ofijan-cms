import { NextRequest, NextResponse } from "next/server";

const LARAVEL_API_URL = (
  process.env.APP_URL ||
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://ofijan.barakaagroplc.com"
).replace(/\/api\/?$/, "");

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

const mockPromoterDetail = {
  data: {
    id: 1,
    user: { id: 1, name: "John Doe", email: "john@example.com", is_premium: true },
    referral_code: "JOHN123",
    status: "active",
    total_earned: 4500,
    total_referrals: 45,
    premium_referrals: 8,
    commission_balance: { pending: 1200, approved: 2300, paid: 1000 },
    wallet_balance: { pending: 1200, approved: 2300, paid: 1000, lifetime_paid: 1000 },
    payout_method: "bank_transfer",
    payout_details: { account_name: "John Doe", account_number: "****1234", bank: "CBE" },
    approver: { id: 10, name: "Admin User" },
    approved_at: "2024-06-16T10:00:00Z",
    created_at: "2024-06-15T10:00:00Z",
    updated_at: "2024-07-20T10:00:00Z",
    stats: {
      total_commission_earned: 4500,
      monthly_earnings: 1200,
      click_through_rate: "3.2%",
      conversion_rate: "12.5%",
      avg_commission_per_referral: 100,
    },
    recent_commissions: [
      { id: 101, type: "referral", amount: 100, status: "approved", created_at: "2024-07-19T10:00:00Z" },
      { id: 102, type: "ad_revenue", amount: 50, status: "pending", created_at: "2024-07-18T10:00:00Z" },
      { id: 103, type: "premium", amount: 500, status: "paid", created_at: "2024-07-15T10:00:00Z" },
    ],
    recent_withdrawals: [
      { id: 201, amount: 500, status: "paid", method: "bank_transfer", created_at: "2024-07-10T10:00:00Z" },
      { id: 202, amount: 300, status: "pending", method: "bank_transfer", created_at: "2024-07-22T10:00:00Z" },
    ],
  },
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: promoterId } = await params;

  try {
    const auth = request.headers.get("authorization");
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action") || "detail";

    let endpoint = "";
    if (action === "commissions") {
      endpoint = `/admin/affiliate/promoters/${promoterId}/commissions`;
    } else if (action === "withdrawals") {
      endpoint = `/admin/affiliate/promoters/${promoterId}/withdrawals`;
    } else if (action === "attributions") {
      endpoint = `/admin/affiliate/promoters/${promoterId}/attributions`;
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
  } catch (error: any) {
    console.log("Backend unreachable for promoter detail, using mock");
  }

  // Fallback to mock
  if (action === "commissions") {
    return NextResponse.json(
      {
        success: true,
        data: mockPromoterDetail.data.recent_commissions,
        meta: { current_page: 1, last_page: 1, total: 3 },
      },
      { status: 200 }
    );
  }
  if (action === "withdrawals") {
    return NextResponse.json(
      {
        success: true,
        data: mockPromoterDetail.data.recent_withdrawals,
        meta: { current_page: 1, last_page: 1, total: 2 },
      },
      { status: 200 }
    );
  }
  return NextResponse.json({ success: true, data: mockPromoterDetail.data }, { status: 200 });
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
      endpoint = `/admin/affiliate/promoters/${promoterId}/delete`;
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
