import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl } from "@/lib/backend-url";

// Backend API configuration
const LARAVEL_API_URL = getBackendBaseUrl();

/**
 * GET /api/ads/statistics
 *
 * The Laravel backend has no /api/v1/ads/statistics route (it returns 404).
 * Build the summary from the ads list instead so callers get a valid answer.
 */
export async function GET(request: NextRequest) {
  try {
    const url = `${LARAVEL_API_URL}/api/v1/ads`;

    const headers: HeadersInit = {
      Accept: "application/json",
    };

    const authHeader = request.headers.get("authorization");
    if (authHeader) {
      headers["Authorization"] = authHeader;
    }

    const response = await fetch(url, {
      method: "GET",
      headers,
      credentials: "include",
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      return NextResponse.json(
        { error: data?.message || `Backend error: ${response.status}` },
        { status: response.status }
      );
    }

    const list: any[] = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
    const now = Date.now();
    const placements = new Set<string>();
    let active = 0;
    let expired = 0;

    for (const ad of list) {
      if (ad?.placement) placements.add(ad.placement);
      if (!ad?.is_active) continue;
      const start = new Date(ad.start_date).getTime();
      const end = new Date(ad.expiration_date).getTime();
      if (!Number.isNaN(end) && end < now) expired += 1;
      else if ((Number.isNaN(start) || start <= now) && (Number.isNaN(end) || end >= now)) active += 1;
    }

    return NextResponse.json({
      total_ads: list.length,
      active_ads: active,
      expired_ads: expired,
      ads_by_placement: Array.from(placements).map((placement) => ({ placement })),
    });
  } catch (error) {
    console.error("[GET Ads Stats] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch ad statistics" },
      { status: 500 }
    );
  }
}
