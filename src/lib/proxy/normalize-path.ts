/**
 * Normalize a proxy request path by stripping the /v1 prefix.
 *
 * Frontend API calls go through /api/v1/..., but the proxy's internal route
 * tables (PUBLIC_ROUTES, EMPTY_DATA_ROUTES, NODEJS_ROUTES, etc.) use
 * non-prefixed keys for historical reasons.
 *
 * The `fullPath` comes from joining the `path` segments extracted by Next.js's
 * catch-all `[...path]` route handler. For a request to /api/v1/admin/exams,
 * Next.js passes `path = ["v1", "admin", "exams"]`, yielding
 * `fullPath = "/v1/admin/exams"`.
 *
 * This function strips the `/v1` prefix (with its trailing slash) so the
 * normalized path can be used for route lookups.
 *
 * @param fullPath - The raw path assembled from Next.js's catch-all segments.
 * @returns The normalized path with `/v1/` prefix removed.
 *
 * @example
 * normalizeProxyPath("/v1/admin/bi/dashboard/all")
 * // => "/admin/bi/dashboard/all"
 *
 * @example
 * normalizeProxyPath("/v1/colleges")
 * // => "/colleges"
 *
 * @example
 * normalizeProxyPath("/admin/feedback")
 * // => "/admin/feedback"  (no /v1 prefix, unchanged)
 */
export function normalizeProxyPath(fullPath: string): string {
  // Strip both /v1/ and /api/v1/ prefixes
  return fullPath.replace(/^\/(api\/)?v1\//, "/");
}

/**
 * Additional utility: strip consecutive slashes from a path.
 * This is used as a fallback lookup key for EMPTY_DATA_ROUTES.
 *
 * @example
 * cleanProxyPath("//admin/bi/dashboard/all")
 * // => "admin/bi/dashboard/all"
 */
export function cleanProxyPath(normalizedPath: string): string {
  return normalizedPath.replace(/\/+/g, "");
}
