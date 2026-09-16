import { NextRequest, NextResponse } from "next/server";

const LARAVEL_API_URL = (
  process.env.APP_URL ||
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://ofijan.barakaagroplc.com"
).replace(/\/api\/?$/, "");

// Mock data for points settings
const mockSettings = {
  referral_points_per_signup: 100,
  referral_points_per_premium_conversion: 500,
  learning_points_per_minute: 1,
  session_points_cap: 100,
  daily_points_cap: 500,
  social_media_share_points: 25,
  social_media_follow_points: 10,
  max_referrals_per_user: 50,
  points_expiry_days: 365,
  premium_unlock_threshold: 10000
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
      "/referrals/settings",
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

  return NextResponse.json({ success: true, data: mockSettings }, { status: 200 });
}

export async function PUT(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const body = await request.text();
    const { status, data } = await proxyToBackend(
      "/referrals/settings",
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
    console.log("Backend unreachable, updating mock data");
  }

  const bodyData = await request.json();
  const updatedSettings = { ...mockSettings, ...bodyData };
  return NextResponse.json({ success: true, data: updatedSettings }, { status: 200 });
}
