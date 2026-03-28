import { NextRequest, NextResponse } from "next/server";

// Use local development backend for development, production backend for production
const LARAVEL_API_URL = process.env.NODE_ENV === 'production' 
  ? "https://ofijan.barakaagroplc.com" 
  : "http://localhost:3001";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return proxyRequest(request, resolvedParams.path);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return proxyRequest(request, resolvedParams.path);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return proxyRequest(request, resolvedParams.path);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return proxyRequest(request, resolvedParams.path);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return proxyRequest(request, resolvedParams.path);
}

async function proxyRequest(request: NextRequest, path: string[]) {
  const pathString = path.join("/");
  // Forward to Laravel backend - endpoints are under /api
  const url = `${LARAVEL_API_URL}/api/${pathString}`;
  
  // CRITICAL DEBUG: Log all incoming headers
  console.log("=====[API PROXY DEBUG START]=====");
  console.log(`[API Proxy] Forwarding to: ${url}`);
  console.log(`[API Proxy] ${request.method} ${url}`);
  
  // Debug ALL headers
  console.log("[API Proxy] ALL REQUEST HEADERS:");
  request.headers.forEach((value, key) => {
    console.log(`  ${key}: ${value}`);
  });

  // Get the request body for POST/PUT/DELETE
  let body = null;
  if (request.method !== "GET") {
    try {
      body = await request.text();
    } catch (e) {
      // Ignore body parsing errors
    }
  }

  // Get headers from the original request
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    "Accept": "application/json",
  };

  // Forward authorization header if present (try both lowercase and uppercase)
  const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
  console.log("[API Proxy] Authorization header check:");
  console.log(`  - lowercase 'authorization': ${request.headers.get("authorization") ? "FOUND" : "NOT FOUND"}`);
  console.log(`  - uppercase 'Authorization': ${request.headers.get("Authorization") ? "FOUND" : "NOT FOUND"}`);
  
  if (authHeader) {
    // authHeader already includes "Bearer " prefix, so just use it directly
    headers["Authorization"] = authHeader;
    console.log(`[API Proxy] ✓ Forwarding auth header: ${authHeader.substring(0, 30)}...`);
  } else {
    console.log(`[API Proxy] ✗ No auth header found in request - will check x-auth-token`);
    // Also check for token in cookie or custom header
    const token = request.headers.get("x-auth-token") || request.headers.get("X-Auth-Token");
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
      console.log(`[API Proxy] Using token from x-auth-token header`);
    }
  }

  try {
    console.log("[API Proxy] Making request to Laravel...");
    
    // Create headers object - include all necessary headers
    const fetchHeaders: Record<string, string> = {
      "Content-Type": "application/json",
      "Accept": "application/json",
    };
    
    // Add authorization header if present
    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
    if (authHeader) {
      fetchHeaders["Authorization"] = authHeader;
      console.log(`[API Proxy] ✓ Adding Authorization header: ${authHeader.substring(0, 30)}...`);
    } else {
      console.log(`[API Proxy] ✗ No Authorization header found`);
    }
    
    // Also check for custom token header
    const customToken = request.headers.get("x-auth-token");
    if (customToken) {
      fetchHeaders["Authorization"] = `Bearer ${customToken}`;
      console.log(`[API Proxy] Using token from x-auth-token`);
    }
    
    console.log("[API Proxy] HEADERS SENT TO LARAVEL:", fetchHeaders);
    
    const response = await fetch(url, {
      method: request.method,
      headers: fetchHeaders,
      body: body,
      // Include credentials for cookies
      credentials: "include",
    });

    console.log(`[API Proxy] Response status: ${response.status} ${response.statusText}`);
    console.log(`[API Proxy] Response headers:`, Object.fromEntries(response.headers.entries()));
    
    // Handle non-success responses
    if (!response.ok) {
      let errorData;
      try {
        errorData = await response.json();
      } catch (e) {
        errorData = { message: response.statusText };
      }
      
      console.log(`[API Proxy] Backend error response:`, errorData);
      console.log("=====[API PROXY DEBUG END]=====");
      
      return NextResponse.json(
        { 
          error: "Backend server error", 
          status: response.status,
          statusText: response.statusText,
          backend_url: LARAVEL_API_URL,
          backend_response: errorData
        },
        { status: response.status }
      );
    }
    
    // Debug what headers we're sending to Laravel
    console.log("[API Proxy] HEADERS SENT TO LARAVEL:");
    console.log(`  Content-Type: ${headers["Content-Type"]}`);
    console.log(`  Accept: ${headers["Accept"]}`);
    console.log(`  Authorization: ${headers["Authorization"] ? "Bearer " + headers["Authorization"].substring(0, 30) + "..." : "NOT SET"}`);

    // Check if response is JSON
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      const data = await response.json();
      console.log(`[API Proxy] Response data:`, JSON.stringify(data).substring(0, 200));
      console.log("=====[API PROXY DEBUG END]=====");

      // Add debug headers to response
      const responseHeaders = new Headers();
      responseHeaders.set("Content-Type", "application/json");
      responseHeaders.set("X-Proxy-Debug", `Auth: ${authHeader ? 'Yes' : 'No'}, URL: ${url}`);

      return NextResponse.json(data, {
        status: response.status,
        headers: responseHeaders,
      });
    } else {
      // Response is not JSON - return the text content for debugging
      const text = await response.text();
      console.log(`[API Proxy] Non-JSON response:`, text.substring(0, 500));
      console.log("=====[API PROXY DEBUG END]=====");
      
      return NextResponse.json(
        { error: "Invalid response from Laravel", message: text.substring(0, 200) },
        { status: 502 }
      );
    }
  } catch (error: any) {
    console.error("[API Proxy] Error:", error.message);
    console.error("[API Proxy] Stack:", error.stack);
    
    // Provide more detailed error information
    const errorDetails = {
      error: "Failed to connect to backend server",
      message: error.message,
      backend_url: LARAVEL_API_URL,
      requested_path: pathString,
      timestamp: new Date().toISOString(),
      stack: error.stack
    };
    
    return NextResponse.json(errorDetails, { status: 502 });
  }
}
