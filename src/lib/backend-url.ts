/**
 * Centralized backend URL resolver for server-side API proxy routes.
 *
 * Problem this solves:
 * On Vercel, if an environment variable (NEXT_PUBLIC_API_URL / API_URL / APP_URL /
 * LARAVEL_API_URL) is accidentally set to a local dev URL (e.g. http://localhost:8000
 * or http://127.0.0.1:8000), serverless functions running in the cloud try to reach
 * "localhost" inside the Vercel network — which doesn't exist — and every proxied
 * request fails with a 502 (Bad Gateway).
 *
 * This resolver:
 *  - strips a trailing /api so callers can append /api/v1/... safely
 *  - ignores localhost/127.0.0.1 values when running on Vercel (VERCEL env is set)
 *  - always falls back to the real production backend
 */

const PRODUCTION_BACKEND = "https://ofijan.barakaagroplc.com";

function stripApiSuffix(url: string): string {
  return url.replace(/\/api\/?$/, "");
}

function isLocalhost(url: string): boolean {
  return /^(https?:\/\/)?(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?/i.test(url);
}

export function getBackendBaseUrl(): string {
  const raw =
    process.env.APP_URL ||
    process.env.API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.LARAVEL_API_URL ||
    PRODUCTION_BACKEND;

  const isVercel = !!process.env.VERCEL;

  if (isVercel && isLocalhost(raw)) {
    // Running in the cloud but env points to a local dev server — unreachable.
    return PRODUCTION_BACKEND;
  }

  return stripApiSuffix(raw);
}

export function getBackendApiUrl(path = ""): string {
  const base = getBackendBaseUrl();
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}/api${cleanPath}`;
}

export const PRODUCTION_API_URL = PRODUCTION_BACKEND;
