import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl } from "@/lib/backend-url";

// Diagnostic probe endpoint: forwards an arbitrary HTTP method + path to the
// Laravel backend using the caller's Bearer token, and returns the RAW backend
// response (status + body text) so admin can see exactly what the backend
// returns — no proxy sanitization, no generic "Backend server error".
//
// Used by /admin/api-probe. The page itself is gated by the CMS admin layout;
// this route additionally requires a Bearer token (forwarded verbatim) so the
// backend enforces real auth/permissions on the target path.

const BACKEND = getBackendBaseUrl().replace(/\/api\/?$/, "");

// Cap the captured body — a broken backend can return megabytes of HTML/logs.
const MAX_BODY = 200_000;

const ALLOWED_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);

function sanitizeProbePath(p: unknown): string | null {
  if (typeof p !== "string") return null;
  const path = p.trim();
  if (!path.startsWith("/")) return null;
  // Block path traversal, URL schemes, and whitespace injection.
  if (path.includes("://") || path.includes("..") || /\s/.test(path)) return null;
  return path;
}

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return NextResponse.json(
      { error: "Authentication required", message: "Missing Bearer token" },
      { status: 401 }
    );
  }

  let payload: any;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const path = sanitizeProbePath(payload?.path);
  if (!path) {
    return NextResponse.json(
      { error: "Invalid path", message: "Path must start with / and contain no .., scheme, or spaces" },
      { status: 400 }
    );
  }

  const method = String(payload?.method || "GET").toUpperCase();
  if (!ALLOWED_METHODS.has(method)) {
    return NextResponse.json({ error: `Unsupported method: ${method}` }, { status: 400 });
  }

  const url = `${BACKEND}/api/v1${path}`;

  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
    Authorization: authHeader,
  };

  let body: string | undefined;
  if (method !== "GET") {
    const rawBody = payload?.body;
    if (rawBody != null && rawBody !== "") {
      // Accept either a raw JSON string or an already-parsed object.
      body = typeof rawBody === "string" ? rawBody : JSON.stringify(rawBody);
      headers["Content-Type"] = "application/json";
    }
  }

  const start = Date.now();
  try {
    const response = await fetch(url, {
      method,
      headers,
      body,
      signal: AbortSignal.timeout(15_000),
      redirect: "manual",
    });
    const responseTimeMs = Date.now() - start;

    let rawBody = "";
    let truncated = false;
    try {
      rawBody = await response.text();
      if (rawBody.length > MAX_BODY) {
        truncated = true;
        rawBody = rawBody.slice(0, MAX_BODY);
      }
    } catch {
      rawBody = "(unreadable response body)";
    }

    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((v, k) => {
      responseHeaders[k] = v;
    });

    return NextResponse.json({
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
      responseTimeMs,
      url,
      method,
      contentType: response.headers.get("content-type") || "",
      body: rawBody,
      truncated,
      responseHeaders,
      backend: BACKEND,
    });
  } catch (err: any) {
    const responseTimeMs = Date.now() - start;
    const isTimeout = err?.name === "AbortError";
    return NextResponse.json(
      {
        ok: false,
        status: null,
        statusText: "",
        responseTimeMs,
        url,
        method,
        contentType: "",
        body: "",
        truncated: false,
        responseHeaders: {},
        backend: BACKEND,
        error: isTimeout ? "Request timed out after 15s" : err?.message || "Request failed",
      },
      { status: 502 }
    );
  }
}
