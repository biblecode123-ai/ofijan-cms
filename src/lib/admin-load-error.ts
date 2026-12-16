/** Shared load-error wording for admin list pages. */
import { ApiError } from "@/lib/api";

/**
 * A message an admin can act on when a load fails. A 404 means the backend
 * this CMS talks to doesn't have the endpoint yet; 401 and 403 are about the
 * login.
 */
export function describeLoadError(err: unknown, what: string): string {
  const status = err instanceof ApiError ? err.status : 0;
  if (status === 404) {
    return `The backend this CMS is connected to doesn't have the ${what} endpoints yet. Update it to the latest backend code and run its migrations.`;
  }
  if (status === 403) {
    return `Your account doesn't have admin access to ${what}.`;
  }
  if (err instanceof Error && /authentication|log in/i.test(err.message)) {
    return "Your session has ended. Log in again as an admin.";
  }
  return err instanceof Error && err.message ? err.message : `Couldn't load ${what}.`;
}
