/**
 * Shared session-expiry detection for 401 responses, plus a SILENT TOKEN
 * REFRESH pipeline.
 *
 * A 401 on a DATA endpoint (dashboard widget, data table, etc.) must NEVER
 * wipe the user's session by itself — the dashboard fires ~13 parallel queries
 * and the backend legitimately 401s several of them (missing routes, permission
 * gaps) even for a valid admin token. Wiping on any single 401 (or on a small
 * burst) caused the "logs out and back in very fast" loop.
 *
 * The only reliable signal of a dead session is a 401 from an IDENTITY
 * endpoint (/user, /auth/me, /auth/check). So:
 *   - Identity-endpoint 401  -> try silent refresh once (if a refresh token is
 *                               stored); only wipe if that fails.
 *   - Data-endpoint 401      -> verify the token against the identity endpoint
 *                               once (debounced); only wipe if THAT also 401s
 *                               AND the silent refresh fails.
 *
 * The backend (Laravel Sanctum) currently issues only a single Bearer token at
 * login, so no refresh token is stored and the refresh attempt returns false —
 * the pipeline degrades to the previous immediate-logout behavior. As soon as
 * the backend returns a `refresh_token` at login (and exposes POST
 * /auth/refresh), the silent refresh activates automatically.
 */

// Note: entries are slash-normalized (no leading/trailing slash) because
// fetcher.ts's buildUrl produces endpoints WITHOUT leading slashes ("user",
// "auth/me") while api.ts passes them WITH slashes ("/user", "/auth/me").
const AUTH_SESSION_ENDPOINTS = ['user', 'auth/me', 'auth/check', 'auth/user', 'me', 'profile'];

export function isIdentityEndpoint(endpoint?: string): boolean {
  if (typeof window === 'undefined' || !endpoint) return false;
  const normalized = endpoint.split('?')[0].replace(/^\/+/, '').replace(/\/+$/, '');
  return AUTH_SESSION_ENDPOINTS.some((e) => {
    // Exact match for user/me/profile (their sub-paths like user/cv-data are
    // data endpoints and must NOT count); prefix match only for auth/* checks.
    if (normalized === e) return true;
    return e.startsWith('auth/') && normalized.startsWith(e + '/');
  });
}

// ---------------------------------------------------------------------------
// Silent token refresh
// ---------------------------------------------------------------------------

let _refreshInFlight: Promise<boolean> | null = null;
let _lastRefreshFailure = 0;
const REFRESH_COOLDOWN_MS = 30000; // after a failed refresh, wait before trying again
const REFRESH_ENDPOINT = '/auth/refresh';

/** Persist (or clear) the refresh token. Safe on the server. */
export function storeRefreshToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) localStorage.setItem('refresh_token', token);
    else localStorage.removeItem('refresh_token');
  } catch {
    // Storage unavailable — ignore, the pipeline just degrades.
  }
}

const getRefreshToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem('refresh_token');
  } catch {
    return null;
  }
};

/**
 * Try to silently re-authenticate using the stored refresh token.
 *
 * - No refresh token stored  -> resolves false immediately (no request).
 * - A refresh is in flight   -> shares that attempt (parallel identity 401s
 *                               from the dashboard fire ONE refresh call).
 * - A refresh failed recently -> resolves false (cooldown prevents a storm).
 * - POST /auth/refresh       -> on 200: saves the new access token (and rotated
 *                               refresh token / user if returned), dispatches
 *                               `auth:token-refreshed`, resolves true.
 *                             -> on any failure: discards the dead refresh
 *                               token, resolves false (caller decides to wipe).
 *
 * Uses a raw fetch (NOT fetchApi) so a 401 here can't recurse back into the
 * auth-error handler.
 */
export function trySilentRefresh(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);

  const refreshToken = getRefreshToken();
  if (!refreshToken) return Promise.resolve(false);

  const now = Date.now();
  if (_refreshInFlight) return _refreshInFlight;
  if (now - _lastRefreshFailure < REFRESH_COOLDOWN_MS) return Promise.resolve(false);

  _refreshInFlight = doRefresh(refreshToken).finally(() => {
    _refreshInFlight = null;
  });
  return _refreshInFlight;
}

async function doRefresh(refreshToken: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/v1${REFRESH_ENDPOINT}`, {
      method: 'POST',
      // Match fetchApi's headers so Laravel answers with JSON instead of a
      // 302 redirect / HTML page.
      headers: {
        'Accept': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ refresh_token: refreshToken }),
    });

    if (!res.ok) {
      _lastRefreshFailure = Date.now();
      storeRefreshToken(null); // refresh token is dead too — discard it
      return false;
    }

    const data = await res.json().catch(() => ({}));
    const payload = data?.data ?? data;
    const newToken = payload?.token || payload?.access_token;
    if (!newToken) {
      _lastRefreshFailure = Date.now();
      storeRefreshToken(null);
      return false;
    }

    // Rotate: persist the new access token (+ any new refresh token / user).
    try {
      localStorage.setItem('token', newToken);
    } catch {
      // ignore storage errors
    }
    if (payload?.refresh_token) {
      storeRefreshToken(payload.refresh_token);
    }
    if (payload?.user) {
      try {
        localStorage.setItem('user', JSON.stringify(payload.user));
      } catch {
        // ignore storage errors
      }
    }
    window.dispatchEvent(
      new CustomEvent('auth:token-refreshed', { detail: { user: payload?.user ?? null } })
    );
    return true;
  } catch {
    // Network error during refresh. NOTE: the caller (handleIdentity401) still
    // wipes the session because the identity endpoint already rejected the
    // token — this just means the refresh attempt couldn't save it.
    _lastRefreshFailure = Date.now();
    return false;
  }
}

// ---------------------------------------------------------------------------
// Identity-401 gate: refresh first, wipe only if refresh fails.
// ---------------------------------------------------------------------------

let _lastAuthErrorTime = 0;

/**
 * Called whenever an identity endpoint 401s (or the /user verification 401s).
 * Tries silent refresh once; only if that fails does it wipe the session
 * (remove token + refresh token, dispatch auth:token-expired, debounced).
 */
export function handleIdentity401(): void {
  if (typeof window === 'undefined') return;

  // No refresh token stored (the current backend issues only a single Bearer
  // token at login): there is nothing to try — wipe synchronously. This keeps
  // the pre-refresh behavior (and the api-handle-auth-error tests) intact.
  if (!getRefreshToken()) {
    wipeSession();
    return;
  }

  trySilentRefresh().then((refreshed) => {
    if (refreshed) return; // token replaced — session survives
    wipeSession();
  });
}

/**
 * Debounced session wipe: removes the token + refresh token and dispatches
 * `auth:token-expired`. The token is ONLY removed when the event is actually
 * dispatched — during the 2s debounce window nothing is removed, so the
 * auth-store listener can restore the token from backup (removing without
 * dispatching strands the session with a missing token forever).
 */
function wipeSession(): void {
  const now = Date.now();
  const msSinceLast = now - _lastAuthErrorTime;
  if (msSinceLast > 2000 || _lastAuthErrorTime === 0) {
    _lastAuthErrorTime = now;
    try {
      localStorage.removeItem('token');
      storeRefreshToken(null);
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new CustomEvent('auth:token-expired'));
  }
}

/**
 * Reset all debounce/cooldown state (used by api.ts's resetAuthErrorDispatch
 * so tests can force the next 401 to act immediately).
 */
export function resetAuthErrorState(): void {
  _lastAuthErrorTime = 0;
  _lastVerifyTime = 0;
  _verificationInFlight = false;
  _refreshInFlight = null;
  _lastRefreshFailure = 0;
}

// ---------------------------------------------------------------------------
// Session verification: when a data endpoint 401s, confirm the token is truly
// dead by hitting the identity endpoint. Shared across api.ts and fetcher.ts.
// ---------------------------------------------------------------------------

let _verificationInFlight = false;
let _lastVerifyTime = 0;
const VERIFY_DEBOUNCE_MS = 5000;

/**
 * Called on any 401 that is NOT from an identity endpoint. Verifies the token
 * against `/user` once (debounced). Only if that identity check also 401s —
 * AND silent refresh fails — do we wipe the session. A successful /user
 * response means the 401 was endpoint-specific — session stays intact.
 */
export function verifySessionOnData401(): void {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  if (_verificationInFlight || now - _lastVerifyTime < VERIFY_DEBOUNCE_MS) return;
  _verificationInFlight = true;
  _lastVerifyTime = now;

  const token = localStorage.getItem('token');
  fetch('/api/v1/user', {
    // Match fetchApi's headers so Laravel answers with a 401 JSON status
    // instead of a 302 redirect / HTML error page for a dead token.
    headers: {
      'Accept': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    credentials: 'include',
  })
    .then((res) => {
      if (res.status === 401) {
        // Identity endpoint confirms the token is dead -> give silent refresh
        // one chance before wiping.
        handleIdentity401();
      }
    })
    .catch(() => {
      // Network error — do NOT log the user out on a flaky connection.
    })
    .finally(() => {
      _verificationInFlight = false;
    });
}
