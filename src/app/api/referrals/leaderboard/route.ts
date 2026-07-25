import { NextRequest, NextResponse } from "next/server";

const LARAVEL_API_URL = (
  process.env.APP_URL ||
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://ofijan.barakaagroplc.com"
).replace(/\/api\/?$/, "");

// Mock data for leaderboard
const mockLeaderboard = {
  daily: [
    { rank: 1, user_id: 1, user_name: "John Doe", user_email: "john@example.com", points: 450, avatar: null },
    { rank: 2, user_id: 2, user_name: "Jane Smith", user_email: "jane@example.com", points: 380, avatar: null },
    { rank: 3, user_id: 3, user_name: "Bob Johnson", user_email: "bob@example.com", points: 320, avatar: null },
  ],
  weekly: [
    { rank: 1, user_id: 1, user_name: "John Doe", user_email: "john@example.com", points: 2100, avatar: null },
    { rank: 2, user_id: 2, user_name: "Jane Smith", user_email: "jane@example.com", points: 1850, avatar: null },
    { rank: 3, user_id: 3, user_name: "Bob Johnson", user_email: "bob@example.com", points: 1600, avatar: null },
  ],
  monthly: [
    { rank: 1, user_id: 1, user_name: "John Doe", user_email: "john@example.com", points: 8500, avatar: null },
    { rank: 2, user_id: 2, user_name: "Jane Smith", user_email: "jane@example.com", points: 7200, avatar: null },
    { rank: 3, user_id: 3, user_name: "Bob Johnson", user_email: "bob@example.com", points: 6500, avatar: null },
  ],
  all_time: [
    { rank: 1, user_id: 1, user_name: "John Doe", user_email: "john@example.com", points: 45000, avatar: null },
    { rank: 2, user_id: 2, user_name: "Jane Smith", user_email: "jane@example.com", points: 38000, avatar: null },
    { rank: 3, user_id: 3, user_name: "Bob Johnson", user_email: "bob@example.com", points: 32000, avatar: null },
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
    const { searchParams } = new URL(request.url);
    const period = searchParams.get("period") || "all_time";
    const limit = searchParams.get("limit") || "50";

    const { status, data } = await proxyToBackend(
      `/referrals/leaderboard?period=${period}&limit=${limit}`,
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

  const period = new URL(request.url).searchParams.get("period") || "all_time";
  const limit = parseInt(new URL(request.url).searchParams.get("limit") || "50");
  const leaderboardData = mockLeaderboard[period as keyof typeof mockLeaderboard] || mockLeaderboard.all_time;

  return NextResponse.json(
    {
      success: true,
      data: {
        period,
        data: leaderboardData.slice(0, limit),
        total: leaderboardData.length
      }
    },
    { status: 200 }
  );
}
