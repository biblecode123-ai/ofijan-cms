import { NextRequest, NextResponse } from "next/server";

// Backend API configuration
const rawLaravelUrl = process.env.APP_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL ||
  'https://ofijan.barakaagroplc.com';
const productionFallbackUrl = process.env.PRODUCTION_API_URL || 'https://ofijan.barakaagroplc.com';
const LARAVEL_API_URL = rawLaravelUrl.replace(/\/api\/?$/, '');
const PRODUCTION_API_URL = productionFallbackUrl.replace(/\/api\/?$/, '');

async function proxyToBackend(
  request: NextRequest,
  method: string,
  id: string,
  body?: any
) {
  try {
    const url = `${LARAVEL_API_URL}/api/v1/ads/${id}`;
    
    // Get headers from original request
    const headers: HeadersInit = {
      'Accept': 'application/json',
    };
    
    // Forward authorization if present
    const authHeader = request.headers.get('authorization');
    if (authHeader) {
      headers['Authorization'] = authHeader;
    }
    
    // Forward content-type for requests with body
    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    const options: RequestInit = {
      method,
      headers,
      credentials: 'include',
    };

    if (body) {
      options.body = body instanceof FormData ? body : JSON.stringify(body);
    }

    console.log(`[Ads Proxy] ${method} ${url}`);
    
    const response = await fetch(url, options);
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
    console.error(`[Ads Proxy] ${method} error:`, error);
    return NextResponse.json(
      { error: `Failed to ${method.toLowerCase()} ad` },
      { status: 500 }
    );
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  return proxyToBackend(request, 'GET', id);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  
  const contentType = request.headers.get("content-type") || "";
  let body: any;
  
  if (contentType.includes("multipart/form-data")) {
    body = await request.formData();
  } else {
    body = await request.json().catch(() => ({}));
  }
  
  return proxyToBackend(request, 'PUT', id, body);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  return proxyToBackend(request, 'DELETE', id);
}
