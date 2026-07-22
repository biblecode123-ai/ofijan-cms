import { NextRequest, NextResponse } from "next/server";

// Backend API configuration
const rawLaravelUrl = process.env.APP_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL ||
  'https://ofijan.barakaagroplc.com';
const productionFallbackUrl = process.env.PRODUCTION_API_URL || 'https://ofijan.barakaagroplc.com';
const LARAVEL_API_URL = rawLaravelUrl.replace(/\/api\/?$/, '');
const PRODUCTION_API_URL = productionFallbackUrl.replace(/\/api\/?$/, '');

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeout: number = 5000
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

async function fetchWithFallback(
  primaryUrl: string,
  fallbackUrl: string,
  options: RequestInit,
  path: string
): Promise<{ response: Response; backend: string }> {
  try {
    const response = await fetchWithTimeout(primaryUrl, options, 3000);
    if (response.ok) {
      return { response, backend: 'primary' };
    }
    console.warn(`[Ads Proxy] Primary backend failed (${response.status}) for ${path}, trying fallback...`);
  } catch (error: any) {
    console.warn(`[Ads Proxy] Primary backend unreachable for ${path}, trying fallback:`, error.message);
  }

  try {
    const response = await fetchWithTimeout(fallbackUrl, options, 5000);
    return { response, backend: 'fallback' };
  } catch (error: any) {
    console.error(`[Ads Proxy] Both backends failed for ${path}:`, error);
    throw error;
  }
}

async function proxyToBackend(
  request: NextRequest,
  method: string,
  body?: any
) {
  try {
<<<<<<< HEAD
    const queryString = request.nextUrl.search;
    const url = `${LARAVEL_API_URL}/api/ads${queryString}`;
    const fallbackUrl = `${PRODUCTION_API_URL}/api/ads${queryString}`;
=======
    const url = `${LARAVEL_API_URL}/api/v1/ads`;
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
    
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
    
    const fetchResult = (process.env.NODE_ENV === 'development' && LARAVEL_API_URL !== PRODUCTION_API_URL)
      ? await fetchWithFallback(url, fallbackUrl, options, '/ads')
      : { response: await fetchWithTimeout(url, options, 5000), backend: 'primary' };

    const response = fetchResult.response;
    const data = await response.json().catch(() => null);

    if (!response.ok) {
      console.error(`[Ads Proxy] Backend error ${response.status}:`, data);
      if (request.method === 'GET' && response.status >= 500) {
        console.warn('[Ads Proxy] Backend failed for ads GET, returning empty ads list');
        return NextResponse.json({ data: [] }, { status: 200 });
      }
      if (request.method === 'GET' && response.status === 401) {
        console.warn('[Ads Proxy] Ads GET returned 401, returning empty ads list');
        return NextResponse.json({ data: [] }, { status: 200 });
      }
      return NextResponse.json(
        { error: data?.message || `Backend error: ${response.status}` },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error(`[Ads Proxy] ${method} error:`, error);
    return NextResponse.json(
      { error: `Failed to ${method.toLowerCase()} ads` },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return proxyToBackend(request, 'GET');
}

export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") || "";
  let body: any;
  
  if (contentType.includes("multipart/form-data")) {
    body = await request.formData();
  } else {
    body = await request.json().catch(() => ({}));
  }
  
  return proxyToBackend(request, 'POST', body);
}
