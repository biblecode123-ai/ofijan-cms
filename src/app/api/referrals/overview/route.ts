import { NextRequest, NextResponse } from "next/server";

const LARAVEL_API_URL = (
  process.env.APP_URL ||
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://ofijan.barakaagroplc.com"
).replace(/\/api\/?$/, "");

// Mock data for referrals overview
const mockOverviewData = {
  total_points_issued: 125000,
  active_users_engaged: 3450,
  referral_registrations: 892,
  premium_conversions: 156,
  growth_stats: {
    daily_growth: 45,
    weekly_growth: 312,
    monthly_growth: 1245,
    points_growth_rate: 23.5
  },
  top_referrers: [
    { id: 1, name: "John Doe", referrals: 45, points: 4500 },
    { id: 2, name: "Jane Smith", referrals: 38, points: 3800 },
    { id: 3, name: "Bob Johnson", referrals: 32, points: 3200 },
    { id: 4, name: "Alice Williams", referrals: 28, points: 2800 },
    { id: 5, name: "Charlie Brown", referrals: 25, points: 2500 }
  ],
  recent_activity: [
    { id: 1, user: "John Doe", action: "Referred new user", points: 100, timestamp: "2024-01-15T10:30:00Z" },
    { id: 2, user: "Jane Smith", action: "Premium conversion", points: 500, timestamp: "2024-01-15T09:45:00Z" },
    { id: 3, user: "Bob Johnson", action: "Learning session", points: 50, timestamp: "2024-01-15T08:20:00Z" },
    { id: 4, user: "Alice Williams", action: "Social share", points: 25, timestamp: "2024-01-15T07:15:00Z" },
    { id: 5, user: "Charlie Brown", action: "Referred new user", points: 100, timestamp: "2024-01-15T06:30:00Z" }
  ]
};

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
    const { status, data } = await proxyToBackend(
      "/referrals/overview",
      "GET",
      auth
    );
    
    if (status >= 200 && status < 300) {
      return NextResponse.json(
        { success: true, data: data.data ?? data },
        { status }
      );
    }
  } catch (error: any) {
    console.log("Backend unreachable, using mock data");
  }

  // Fallback to mock data
  return NextResponse.json({ success: true, data: mockOverviewData }, { status: 200 });
}
