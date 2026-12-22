export type BackendRoleResult =
  | { status: "ok"; role: string }
  | { status: "unauthenticated" | "forbidden" | "unavailable" };

/**
 * Resolve a Sanctum token's role through Laravel before allowing CMS-local
 * administrative handlers to run. The proxy must not infer a role from the
 * mere presence of a bearer token.
 */
export async function resolveBackendRole(
  token: string,
  backendBaseUrl: string,
  fetcher: typeof fetch = fetch,
): Promise<BackendRoleResult> {
  const cleanToken = token.trim();
  if (!cleanToken) return { status: "unauthenticated" };

  const authorization = /^Bearer\s+/i.test(cleanToken)
    ? cleanToken
    : `Bearer ${cleanToken}`;

  try {
    const response = await fetcher(
      `${backendBaseUrl.replace(/\\/+$/, "")}/api/v1/user`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: authorization,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      },
    );

    if (response.status === 401 || response.status === 419) {
      return { status: "unauthenticated" };
    }
    if (response.status === 403) {
      return { status: "forbidden" };
    }
    if (!response.ok) {
      return { status: "unavailable" };
    }

    const payload = await response.json();
    const user = payload?.data ?? payload?.user ?? payload;
    const roleValue =
      user?.role_slug ??
      (typeof user?.role === "string" ? user.role : user?.role?.slug);
    const role = typeof roleValue === "string" ? roleValue.trim().toLowerCase() : "";

    return role ? { status: "ok", role } : { status: "forbidden" };
  } catch {
    return { status: "unavailable" };
  }
}
