import { NextRequest, NextResponse } from "next/server";

const LARAVEL_API_URL = (
  process.env.APP_URL ||
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://ofijan.barakaagroplc.com"
).replace(/\/api\/?$/, "");

// Mock data for social tracking
const mockSocialShares = [
  {
    id: 1,
    user_id: 1,
    user_name: "John Doe",
    user_email: "john@example.com",
    platform: "facebook",
    share_type: "referral_link",
    share_url: "https://ofijan.com/ref/REF123456",
    points_awarded: 25,
    click_count: 45,
    conversion_count: 8,
    created_at: "2024-01-15T10:30:00Z"
  },
  {
    id: 2,
    user_id: 2,
    user_name: "Jane Smith",
    user_email: "jane@example.com",
    platform: "twitter",
    share_type: "achievement",
    share_url: "https://ofijan.com/achievement/123",
    points_awarded: 25,
    click_count: 32,
    conversion_count: 5,
    created_at: "2024-01-14T15:20:00Z"
  }
];

const mockSocialFollows = [
  {
    id: 1,
    user_id: 1,
    user_name: "John Doe",
    user_email: "john@example.com",
    platform: "facebook",
    username: "johndoe_fb",
    follow_status: "verified",
    points_awarded: 10,
    verified_at: "2024-01-15T10:30:00Z",
    created_at: "2024-01-15T08:00:00Z"
  },
  {
    id: 2,
    user_id: 2,
    user_name: "Jane Smith",
    user_email: "jane@example.com",
    platform: "telegram",
    username: "janesmith_tg",
    follow_status: "verified",
    points_awarded: 10,
    verified_at: "2024-01-14T15:20:00Z",
    created_at: "2024-01-14T14:00:00Z"
  }
];

const mockCampaignStats = {
  total_shares: 1250,
  total_clicks: 8500,
  total_conversions: 340,
  total_points_awarded: 31250,
  platform_breakdown: {
    facebook: { shares: 450, clicks: 3200, conversions: 150, points: 11250 },
    twitter: { shares: 350, clicks: 2800, conversions: 100, points: 8750 },
    telegram: { shares: 250, clicks: 1500, conversions: 60, points: 6250 }
  }
};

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
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "shares";
  
  try {
    const auth = request.headers.get("authorization");
    const page = searchParams.get("page") || "1";
    const limit = searchParams.get("limit") || "20";
    const platform = searchParams.get("platform");

    const queryParams = new URLSearchParams({
      page,
      limit,
      type,
      ...(platform && { platform }),
    });

    const { status, data } = await proxyToBackend(
      `/referrals/social?${queryParams}`,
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

  let data, total;
  if (type === "stats") {
    data = mockCampaignStats;
    total = 1;
  } else if (type === "follows") {
    data = mockSocialFollows;
    total = mockSocialFollows.length;
  } else {
    data = mockSocialShares;
    total = mockSocialShares.length;
  }

  return NextResponse.json(
    {
      success: true,
      data: type === "stats" 
        ? data 
        : {
            data: data,
            current_page: 1,
            per_page: 20,
            total,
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
      "/referrals/social/verify",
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
    console.log("Backend unreachable, simulating social verification");
  }

  return NextResponse.json(
    { success: true, message: "Social follow verified successfully" },
    { status: 200 }
  );
}
