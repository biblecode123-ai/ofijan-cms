import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl } from "@/lib/backend-url";

// Backend API configuration
const LARAVEL_API_URL = getBackendBaseUrl();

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
