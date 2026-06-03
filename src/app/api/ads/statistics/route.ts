import { NextRequest, NextResponse } from "next/server";

// Backend API configuration
const rawLaravelUrl = process.env.APP_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL ||
  'https://ofijan.barakaagroplc.com';
const productionFallbackUrl = process.env.PRODUCTION_API_URL || 'https://ofijan.barakaagroplc.com';
const LARAVEL_API_URL = rawLaravelUrl.replace(/\/api\/?$/, '');
const PRODUCTION_API_URL = productionFallbackUrl.replace(/\/api\/?$/, '');

export async function GET(request: NextRequest) {
  try {
    const url = `${LARAVEL_API_URL}/api/ads/statistics`;
    
    // Get headers from original request
    const headers: HeadersInit = {
      'Accept': 'application/json',
    };
    
    // Forward authorization if present
    const authHeader = request.headers.get('authorization');
    if (authHeader) {
      headers['Authorization'] = authHeader;
    }

    console.log(`[Ads Proxy] GET ${url}`);
    
    const response = await fetch(url, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    
    const data = await response.json().catch(() => null);

    if (!response.ok) {
      console.error(`[Ads Proxy] Backend error ${response.status}:`, data);
      if (response.status >= 500) {
        console.warn('[Ads Proxy] Backend failed for ads statistics, returning default stats');
        return NextResponse.json(
          { total_ads: 0, active_ads: 0, total_clicks: 0 },
          { status: 200 }
        );
      }
      return NextResponse.json(
        { error: data?.message || `Backend error: ${response.status}` },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("[GET Ads Stats] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch ad statistics" },
      { status: 500 }
    );
  }
}
