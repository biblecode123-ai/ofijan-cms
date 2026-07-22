import { NextRequest, NextResponse } from "next/server";

// Backend API configuration
const rawLaravelUrl = process.env.APP_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL ||
  'https://ofijan.barakaagroplc.com';
const productionFallbackUrl = process.env.PRODUCTION_API_URL || 'https://ofijan.barakaagroplc.com';
const LARAVEL_API_URL = rawLaravelUrl.replace(/\/api\/?$/, '');
const PRODUCTION_API_URL = productionFallbackUrl.replace(/\/api\/?$/, '');

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const url = `${LARAVEL_API_URL}/api/v1/ads/${id}/toggle`;
    
    // Get headers from original request
    const headers: HeadersInit = {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    };
    
    // Forward authorization if present
    const authHeader = request.headers.get('authorization');
    if (authHeader) {
      headers['Authorization'] = authHeader;
    }

    console.log(`[Ads Proxy] POST ${url}`);
    
    const response = await fetch(url, {
      method: 'POST',
      headers,
      credentials: 'include',
    });
    
    const data = await response.json().catch(() => null);

    if (!response.ok) {
      console.error(`[Ads Proxy] Backend error ${response.status}:`, data);
      return NextResponse.json(
        { error: data?.message || `Backend error: ${response.status}` },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("[Toggle Ad] Error:", error);
    return NextResponse.json(
      { error: "Failed to toggle ad status" },
      { status: 500 }
    );
  }
}
