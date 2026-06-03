import { NextRequest, NextResponse } from "next/server";

// Backend configuration
const rawLaravelUrl = process.env.APP_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL ||
  'https://ofijan.barakaagroplc.com';
const productionFallbackUrl = process.env.PRODUCTION_API_URL || 'https://ofijan.barakaagroplc.com';
const LARAVEL_API_URL = rawLaravelUrl.replace(/\/api\/?$/, '');
const PRODUCTION_API_URL = productionFallbackUrl.replace(/\/api\/?$/, '');

// Fallback fetch function with timeout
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
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

// Intelligent backend fetch with fallback
async function fetchWithFallback(
  primaryUrl: string,
  fallbackUrl: string,
  options: RequestInit,
  path: string
): Promise<{ response: Response; backend: string }> {
  console.log(`[Notifications API] Trying primary backend: ${primaryUrl}`);
  
  // Try primary backend first with timeout
  try {
    const response = await fetchWithTimeout(primaryUrl, options, 3000);
    if (response.ok) {
      console.log(`[Notifications API] Primary backend successful for ${path}`);
      return { response, backend: 'primary' };
    }
    console.warn(`[Notifications API] Primary backend failed (${response.status}), trying fallback...`);
  } catch (error: any) {
    console.warn(`[Notifications API] Primary backend unreachable, trying fallback:`, error.message);
  }

  // Try fallback backend
  console.log(`[Notifications API] Trying fallback backend: ${fallbackUrl}`);
  try {
    const response = await fetchWithTimeout(fallbackUrl, options, 5000);
    if (response.ok) {
      console.log(`[Notifications API] Fallback backend successful for ${path}`);
      return { response, backend: 'fallback' };
    }
    throw new Error(`Fallback backend returned ${response.status}`);
  } catch (error: any) {
    console.error(`[Notifications API] Both backends failed for ${path}:`, error);
    throw new Error(`Both primary and fallback backends failed: ${error.message}`);
  }
}

export async function GET(request: NextRequest) {
  try {
    console.log('[Notifications API] Processing notifications request');

    // Get authorization header
    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");

    // Prepare request options
    const options: RequestInit = {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "X-Requested-With": "XMLHttpRequest",
        ...(authHeader ? { Authorization: authHeader } : {}),
      },
    };

    // Use intelligent fallback logic
    let response: Response;
    let backendUsed: string;
    
    if (process.env.NODE_ENV === 'development' && LARAVEL_API_URL !== PRODUCTION_API_URL) {
      // In development, try local backend first, then fallback to production
      const fallbackResult = await fetchWithFallback(
        `${LARAVEL_API_URL}/api/notifications`,
        `${PRODUCTION_API_URL}/api/notifications`,
        options,
        '/notifications'
      );
      response = fallbackResult.response;
      backendUsed = fallbackResult.backend;
    } else {
      // Production or same URLs - use single backend
      const url = `${LARAVEL_API_URL}/api/notifications`;
      response = await fetchWithTimeout(url, options, 5000);
      backendUsed = 'primary';
    }

    console.log(`[Notifications API] Using ${backendUsed} backend for notifications`);

    if (!response.ok) {
      const responseText = await response.text().catch(() => "Unable to read response");
      let errorData: any = {};
      
      try {
        errorData = JSON.parse(responseText);
      } catch (e) {
        errorData = { message: response.statusText };
      }

      console.error(`[Notifications API] Backend returned ${response.status}:`, {
        backend: backendUsed,
        status: response.status,
        statusText: response.statusText,
        body: responseText.substring(0, 200),
        parsed: errorData
      });

      // Handle 401 gracefully by returning an empty notification list.
      // Notifications are often non-essential and should not break the UI.
      if (response.status === 401) {
        console.warn('[Notifications API] Authentication failed, returning empty notifications');
        return NextResponse.json([], { status: 200 });
      }

      return NextResponse.json(
        {
          error: "Failed to get notifications", 
          message: errorData.message || errorData.error || `Server error (${response.status})`,
          backend: backendUsed
        },
        { status: response.status }
      );
    }

    // Parse successful response
    const data = await response.json();
    console.log(`[Notifications API] Notifications retrieved successfully using ${backendUsed} backend`);

    return NextResponse.json(data, { status: 200 });

  } catch (error: any) {
    console.error("[Notifications API] Error:", error.message);
    
    // Check if it's a connection error
    const isConnectionError = error.code === 'ECONNREFUSED' || 
                               error.message?.includes('fetch failed') ||
                               error.message?.includes('connect') ||
                               error.message?.includes('aborted');
    
    // Return empty notifications array on connection errors to prevent UI issues
    if (isConnectionError) {
      console.log('[Notifications API] Backend unavailable, returning empty notifications');
      return NextResponse.json([], { status: 200 });
    }
    
    return NextResponse.json(
      { 
        error: "Notifications service unavailable", 
        message: "An error occurred while retrieving notifications. Please try again.",
        timestamp: new Date().toISOString(),
      }, 
      { status: 500 }
    );
  }
}
