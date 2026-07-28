import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl } from "@/lib/backend-url";

const LARAVEL_API_URL = getBackendBaseUrl();

/**
 * Health check endpoint to test backend connectivity
 * GET /api/health - Returns status of frontend and backend
 */
export async function GET(request: NextRequest) {
  const checks = {
    frontend: {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
    },
    backend: {
      url: LARAVEL_API_URL,
      status: 'unknown',
      responseTime: null as number | null,
      error: null as string | null,
    }
  };

  // Test backend connection
  const startTime = Date.now();
  try {
    let response = await fetch(`${LARAVEL_API_URL.replace(/\/api\/?$/, '')}/api/v1/health`, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok && response.status === 404) {
      response = await fetch(`${LARAVEL_API_URL.replace(/\/api\/?$/, '')}/api/health`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        signal: AbortSignal.timeout(5000),
      });
    }
    
    checks.backend.responseTime = Date.now() - startTime;
    
    if (response.ok) {
      checks.backend.status = 'healthy';
    } else {
      checks.backend.status = 'unhealthy';
      checks.backend.error = `HTTP ${response.status}: ${response.statusText}`;
    }
  } catch (error: any) {
    checks.backend.responseTime = Date.now() - startTime;
    checks.backend.status = 'unreachable';
    
    if (error.name === 'AbortError') {
      checks.backend.error = 'Connection timed out after 5 seconds';
    } else if (error.message?.includes('fetch failed')) {
      checks.backend.error = 'Cannot establish connection - server may be down or network issue';
    } else {
      checks.backend.error = error.message || 'Unknown connection error';
    }
  }

  const statusCode = checks.backend.status === 'healthy' ? 200 : 503;
  
  return NextResponse.json(checks, { 
    status: statusCode,
    headers: {
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    }
  });
}
