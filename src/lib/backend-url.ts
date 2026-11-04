/**
 * Centralized backend URL resolver for server-side API proxy routes.
 * Values may be supplied with or without a trailing /api suffix.
 */
const PRODUCTION_BACKEND = "https://2019api.ofijan.com";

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
  if (isVercel && isLocalhost(raw)) return PRODUCTION_BACKEND;
  return stripApiSuffix(raw);
}

export function getBackendApiUrl(path = ""): string {
  const base = getBackendBaseUrl();
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}/api${cleanPath}`;
}

export const PRODUCTION_API_URL = PRODUCTION_BACKEND;
