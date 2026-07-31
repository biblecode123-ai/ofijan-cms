/**
 * LIVE END-TO-END TEST — must_change_password first-login flow
 *
 * Drives the REAL backend through the exact endpoints the UI uses, and asserts
 * the frontend's own redirect logic (getRedirectPath / getRobustRoleSlug):
 *
 *   1. Admin creates an encoder / teacher / promoter account via POST /admin/users
 *      with `must_change_password: true` (same payload as the admin create pages).
 *   2. The new user logs in — the login response carries must_change_password: true,
 *      which the login page uses to redirect to /change-password.
 *   3. The user resets their password via PUT /users/{id}/change-password.
 *   4. Re-login returns must_change_password: false → the user lands on the role's
 *      dashboard (e.g. /encoder/dashboard, /teacher/dashboard, /promoter/dashboard).
 *
 * HOW TO RUN (the test auto-SKIPS without admin credentials):
 *
 *   E2E_ADMIN_EMAIL=admin@example.com \
 *   E2E_ADMIN_PASSWORD=secret \
 *   npm test -- e2e-must-change-password
 *
 * Optional env vars:
 *   E2E_API_BASE      default https://ofijan.barakaagroplc.com/api/v1
 *   E2E_EMAIL_DOMAIN  default e2e.test  (email: e2e.<role>.<ts>.<rand>@<domain>)
 *
 * Created accounts are listed at the end so they can be removed afterwards.
 * The dashboard-endpoint probe is INFORMATIVE (warns, never fails): the pages
 * render via graceful fallbacks, and some endpoints (e.g. /promoter/dashboard/all)
 * may legitimately be 5xx until the backend pieces are deployed.
 *
 * SCOPE NOTE: this is an API-level E2E. The "redirected to /change-password"
 * and "lands on the right dashboard" assertions proxy the frontend behaviour
 * by checking (a) the login response carries must_change_password: true — the
 * exact signal the login page uses to redirect — and (b) getRedirectPath()
 * resolves the role's dashboard. A literal browser-URL navigation assertion
 * would require a Playwright browser test; this suite validates the same
 * contract the UI depends on.
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { getRedirectPath } from "@/lib/auth-check";
import { getRobustRoleSlug } from "@/lib/utils";

const API_BASE = (process.env.E2E_API_BASE || "https://ofijan.barakaagroplc.com/api/v1").replace(/\/$/, "");
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD;
const EMAIL_DOMAIN = process.env.E2E_EMAIL_DOMAIN || "e2e.test";

const isConfigured = Boolean(ADMIN_EMAIL && ADMIN_PASSWORD);

interface ApiResult {
  status: number;
  json: any;
}

async function api(
  path: string,
  opts: { method?: string; token?: string; body?: any } = {}
): Promise<ApiResult> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: opts.method || "GET",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let json: any = {};
  try {
    json = JSON.parse(text);
  } catch {
    /* non-JSON — keep {} */
  }
  return { status: res.status, json };
}

function randomEmail(role: string): string {
  return `e2e.${role}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@${EMAIL_DOMAIN}`;
}

function randomPassword(prefix = "E2e!Pass"): string {
  return `${prefix}${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
}

interface RoleCase {
  role: string;
  dashboard: string;
  apiPath: string;
}

const ROLES: RoleCase[] = [
  { role: "encoder", dashboard: "/encoder/dashboard", apiPath: "/content/questions" },
  { role: "teacher", dashboard: "/teacher/dashboard", apiPath: "/teacher/dashboard" },
  { role: "promoter", dashboard: "/promoter/dashboard", apiPath: "/promoter/dashboard/all" },
];

const createdAccounts: { role: string; email: string; password: string }[] = [];

describe.skipIf(!isConfigured)(
  "Live E2E — must_change_password first-login flow",
  () => {
    let adminToken: string;

    // Live hook — give it its own timeout so a slow round-trip can't hit
    // vitest's default 5s hook timeout.
    beforeAll(async () => {
      const res = await api("/login", {
        method: "POST",
        body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
      });
      const token = res.json?.data?.token || res.json?.token;
      if (res.status !== 200 || !token) {
        throw new Error(
          `[E2E] Admin login failed (${res.status}): ${
            res.json?.message || "check E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD"
          }`
        );
      }
      adminToken = token;
    }, 30_000);

    afterAll(() => {
      if (createdAccounts.length > 0) {
        console.log("\n[E2E] Created accounts (for cleanup):");
        for (const a of createdAccounts) {
          console.log(`  ${a.role.padEnd(9)} ${a.email}  (password: ${a.password})`);
        }
        console.log("");
      }
    });

    // Live E2E: 5+ sequential HTTP calls per role against a real backend.
    // Vitest's default 5s timeout is too tight — allow 60s per case.
    it.each(ROLES)("$role: forced reset on first login, then lands on $dashboard", async (tc) => {
      const { role, dashboard, apiPath } = tc;
      const name = `E2E ${role}`; // used in the create payload below
      const email = randomEmail(role);
      const password = randomPassword();
      const nextPassword = randomPassword("E2e!Next");

      // ── 1. Admin creates the account (same payload as the admin create pages) ──
      const createRes = await api("/admin/users", {
        method: "POST",
        token: adminToken,
        body: {
          name,
          email,
          password,
          password_confirmation: password,
          role,
          is_active: true,
          must_change_password: true,
        },
      });
      expect(
        createRes.status,
        `create ${role}: expected <300, got ${createRes.status} — ${createRes.json?.message || ""}`
      ).toBeLessThan(300);
      const created = createRes.json?.data || createRes.json;
      expect(created?.id, `create ${role}: response missing user id`).toBeTruthy();
      expect(created?.must_change_password, `create ${role}: flag not persisted (${role})`).toBe(true);
      createdAccounts.push({ role, email, password });

      // ── 2. First login → must_change_password: true → login page redirects to /change-password ──
      const login1 = await api("/login", { method: "POST", body: { email, password } });
      expect(login1.status, `first login ${role}: expected 200`).toBe(200);
      const user1 = login1.json?.data?.user || login1.json?.user;
      expect(user1, `first login ${role}: no user in response`).toBeTruthy();
      expect(
        user1.must_change_password,
        `first login ${role}: expected must_change_password true (the login page uses this to redirect to /change-password)`
      ).toBe(true);
      const token1 = login1.json?.data?.token || login1.json?.token;

      // ── 3. Change password (same body the change-password page sends) ──
      const changeRes = await api(`/users/${user1.id}/change-password`, {
        method: "PUT",
        token: token1,
        body: {
          current_password: password,
          password: nextPassword,
          password_confirmation: nextPassword,
        },
      });
      expect(
        changeRes.status,
        `change-password ${role}: expected <300, got ${changeRes.status} — ${changeRes.json?.message || ""}`
      ).toBeLessThan(300);
      const changedUser = changeRes.json?.data;
      expect(changedUser?.must_change_password, `change-password ${role}: flag not cleared in response`).toBe(false);

      // ── 4. Re-login → flag false → frontend lands on the role dashboard ──
      const login2 = await api("/login", { method: "POST", body: { email, password: nextPassword } });
      expect(login2.status, `re-login ${role}: expected 200`).toBe(200);
      const user2 = login2.json?.data?.user || login2.json?.user;
      expect(user2, `re-login ${role}: no user in response`).toBeTruthy();
      expect(user2.must_change_password, `re-login ${role}: flag should be false after reset`).toBe(false);

      // Frontend redirect resolution — must land on the role's dashboard.
      const redirectPath = getRedirectPath(getRobustRoleSlug(user2));
      expect(redirectPath, `re-login ${role}: wrong dashboard`).toBe(dashboard);

      // ── 5. Dashboard endpoint access (informative — never fails) ──
      const token2 = login2.json?.data?.token || login2.json?.token;
      const dashRes = await api(apiPath, { token: token2 });
      if (dashRes.status !== 200) {
        console.warn(
          `[E2E] WARN: ${role} dashboard endpoint ${apiPath} returned ${dashRes.status} ` +
            `(${dashRes.json?.message || ""}). The page still renders via graceful fallback, ` +
            `but the backend endpoint may not be deployed yet.`
        );
      } else {
        console.log(`[E2E] OK: ${role} dashboard endpoint ${apiPath} -> 200`);
      }
    }, 60_000);
  }
);

// ── Sanity when NOT configured: only run in CI/unconfigured contexts ──
// Skipped during real runs (isConfigured === true), so it can never break them.
describe.skipIf(isConfigured)("e2e must-change-password (config guard)", () => {
  it("skips the live suite without E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD", () => {
    expect(isConfigured).toBe(false);
  });
});
