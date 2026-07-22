import { NextRequest, NextResponse } from "next/server";

// Backend API configuration
const rawLaravelUrl = process.env.APP_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL ||
  'https://ofijan.barakaagroplc.com';
const productionFallbackUrl = process.env.PRODUCTION_API_URL || 'https://ofijan.barakaagroplc.com';
const LARAVEL_API_URL = rawLaravelUrl.replace(/\/api\/?$/, '');
const PRODUCTION_API_URL = productionFallbackUrl.replace(/\/api\/?$/, '');

export async function fetchWithTimeout(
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

export async function GET(request: NextRequest) {
  try {
<<<<<<< HEAD
    const url = `${LARAVEL_API_URL}/api/ads/statistics`;
    const fallbackUrl = `${PRODUCTION_API_URL}/api/ads/statistics`;
=======
    const url = `${LARAVEL_API_URL}/api/v1/ads/statistics`;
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

    console.log(`[Ads Proxy] GET ${url}`);
    
    const fetchResult = (process.env.NODE_ENV === 'development' && LARAVEL_API_URL !== PRODUCTION_API_URL)
      ? await fetchWithFallback(url, fallbackUrl, { method: 'GET', headers, credentials: 'include' }, '/ads/statistics')
      : { response: await fetchWithTimeout(url, { method: 'GET', headers, credentials: 'include' }, 5000), backend: 'primary' };

    const response = fetchResult.response;
    
    const data = await response.json().catch(() => null);

    if (!response.ok) {
      console.error(`[Ads Proxy] Backend error ${response.status}:`, data);
      if (response.status === 401 || response.status === 404 || response.status >= 500) {
        console.warn('[Ads Proxy] Ads statistics request failed, returning default stats');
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
      { total_ads: 0, active_ads: 0, total_clicks: 0 },
      { status: 200 }
    );
  }
}
