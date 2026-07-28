import { NextRequest, NextResponse } from "next/server";
import { mockResponse } from "@/lib/mock-flag";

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

// Mock fallback data when backend is unreachable
const mockPromotersData = {
  data: [
    {
      id: 1,
      user: { id: 1, name: "John Doe", email: "john@example.com" },
      referral_code: "JOHN123",
      status: "active",
      total_earned: 4500,
      total_referrals: 45,
      commission_balance: { pending: 1200, approved: 2300, paid: 1000 },
      wallet_balance: { pending: 1200, approved: 2300, paid: 1000, lifetime_paid: 1000 },
      created_at: "2024-06-15T10:00:00Z",
      approved_at: "2024-06-16T10:00:00Z",
    },
    {
      id: 2,
      user: { id: 2, name: "Jane Smith", email: "jane@example.com" },
      referral_code: "JANE456",
      status: "pending",
      total_earned: 0,
      total_referrals: 0,
      commission_balance: { pending: 0, approved: 0, paid: 0 },
      wallet_balance: { pending: 0, approved: 0, paid: 0, lifetime_paid: 0 },
      payment_email: "jane@example.com",
      payment_phone: "+251911223344",
      payment_method: "bank_transfer",
      notes: "Experienced tutor with 5 years of teaching",
      created_at: "2024-07-01T08:30:00Z",
    },
    {
      id: 3,
      user: { id: 3, name: "Bob Johnson", email: "bob@example.com" },
      referral_code: "BOB789",
      status: "active",
      total_earned: 8900,
      total_referrals: 78,
      commission_balance: { pending: 3400, approved: 4500, paid: 1000 },
      wallet_balance: { pending: 3400, approved: 4500, paid: 1000, lifetime_paid: 1000 },
      created_at: "2024-03-10T10:00:00Z",
      approved_at: "2024-03-12T10:00:00Z",
    },
    {
      id: 4,
      user: { id: 4, name: "Alice Williams", email: "alice@example.com" },
      referral_code: "ALIC001",
      status: "suspended",
      total_earned: 2300,
      total_referrals: 22,
      commission_balance: { pending: 0, approved: 1500, paid: 800 },
      wallet_balance: { pending: 0, approved: 1500, paid: 800, lifetime_paid: 800 },
      created_at: "2024-01-20T10:00:00Z",
      approved_at: "2024-01-22T10:00:00Z",
    },
    {
      id: 5,
      user: { id: 5, name: "Charlie Brown", email: "charlie@example.com" },
      referral_code: "CHAR001",
      status: "rejected",
      total_earned: 0,
      total_referrals: 0,
      commission_balance: { pending: 0, approved: 0, paid: 0 },
      wallet_balance: { pending: 0, approved: 0, paid: 0, lifetime_paid: 0 },
      payment_email: "charlie@example.com",
      payment_phone: "+251922334455",
      payment_method: "mobile_money",
      notes: "Incomplete documentation provided",
      rejection_reason: "Failed identity verification",
      created_at: "2024-07-05T14:00:00Z",
    },
  ],
  meta: {
    current_page: 1,
    last_page: 1,
    per_page: 20,
    total: 5,
  },
};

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

const mockAnalytics = {
  data: {
    total_promoters: 5,
    active_promoters: 2,
    pending_approvals: 1,
    suspended_count: 1,
    total_earned: 15700,
    total_paid: 2800,
    pending_commissions: 4600,
    monthly_growth: 12.5,
    total_referrals: 145,
    premium_conversions: 12,
    total_attributions: 320,
    commission_distribution: {
      referral: { count: 89, total: 8900 },
      ad_revenue: { count: 45, total: 2250 },
      premium: { count: 12, total: 6000 },
      bonus: { count: 5, total: 2500 },
    },
  },
};

const mockCommissions = {
  data: [
    { id: 101, promoter: { id: 1, name: "John Doe" }, type: "referral", amount: 100, status: "approved", description: "New user signup via referral link", created_at: "2024-07-19T10:00:00Z" },
    { id: 102, promoter: { id: 3, name: "Bob Johnson" }, type: "ad_revenue", amount: 50, status: "pending", description: "Daily ad revenue share", created_at: "2024-07-18T10:00:00Z" },
    { id: 103, promoter: { id: 1, name: "John Doe" }, type: "premium", amount: 500, status: "paid", description: "Premium subscription conversion", created_at: "2024-07-15T10:00:00Z" },
    { id: 104, promoter: { id: 3, name: "Bob Johnson" }, type: "referral", amount: 100, status: "pending", description: "New user signup via referral link", created_at: "2024-07-20T10:00:00Z" },
    { id: 105, promoter: { id: 1, name: "John Doe" }, type: "bonus", amount: 500, status: "approved", description: "Performance bonus - Q3", created_at: "2024-07-12T10:00:00Z" },
  ],
  meta: { current_page: 1, last_page: 1, per_page: 20, total: 5 },
};

const mockWithdrawals = {
  data: [
    { id: 201, promoter: { id: 1, name: "John Doe" }, amount: 500, fee: 25, net_amount: 475, status: "paid", method: "bank_transfer", account_details: { account_name: "John Doe", bank: "CBE" }, created_at: "2024-07-10T10:00:00Z", paid_at: "2024-07-12T10:00:00Z" },
    { id: 202, promoter: { id: 3, name: "Bob Johnson" }, amount: 1000, fee: 50, net_amount: 950, status: "pending", method: "mobile_money", account_details: { phone: "+251911223344" }, created_at: "2024-07-22T10:00:00Z" },
    { id: 203, promoter: { id: 1, name: "John Doe" }, amount: 300, fee: 15, net_amount: 285, status: "pending", method: "bank_transfer", account_details: { account_name: "John Doe", bank: "CBE" }, created_at: "2024-07-22T10:00:00Z" },
  ],
  meta: { current_page: 1, last_page: 1, per_page: 20, total: 3 },
};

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
  } catch (error: any) {
    console.log("Backend unreachable for promoters, using mock data");
  }

  // Fallback to mock data based on action
  if (action === "analytics") {
    return mockResponse(mockAnalytics.data);
  }
  if (action === "commissions") {
    return NextResponse.json({ success: true, data: mockCommissions.data, meta: mockCommissions.meta, _isMock: true }, { status: 200 });
  }
  if (action === "withdrawals") {
    return NextResponse.json({ success: true, data: mockWithdrawals.data, meta: mockWithdrawals.meta, _isMock: true }, { status: 200 });
  }
  // Default: list promoters with search/filter support
  let filtered = [...mockPromotersData.data];
  const statusFilter = searchParams.get("status");
  const q = searchParams.get("q");
  if (statusFilter && statusFilter !== "all") {
    filtered = filtered.filter((p: any) => p.status === statusFilter);
  }
  if (q) {
    const ql = q.toLowerCase();
    filtered = filtered.filter(
      (p: any) =>
        p.user.name.toLowerCase().includes(ql) ||
        p.user.email.toLowerCase().includes(ql) ||
        p.referral_code.toLowerCase().includes(ql)
    );
  }
  const page = parseInt(searchParams.get("page") || "1");
  const perPage = parseInt(searchParams.get("per_page") || "20");
  const start = (page - 1) * perPage;
  const paged = filtered.slice(start, start + perPage);
  return NextResponse.json(
    {
      success: true,
      data: paged,
      meta: { current_page: page, last_page: Math.ceil(filtered.length / perPage), per_page: perPage, total: filtered.length },
      _isMock: true,
    },
    { status: 200 }
  );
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
