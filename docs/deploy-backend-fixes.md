# Deploy Backend Fixes — BI Dashboard + User Stats

This document packages **three fixes** for your Laravel backend that eliminate the 401/500 errors the frontend dashboard was receiving:

| # | Fix | Endpoint | Error |
|---|-----|----------|-------|
| 1 | `BiDashboardController` — replaced (SQL bugs) | `/admin/bi/dashboard/{summary,top-departments,users/distribution,revenue}` | 500 |
| 2 | `UserStatsController` — **new** (missing route) | `/admin/users/stats` | 401/404 |
| 3 | `InspectUsersTable` command — diagnostic tool | `php artisan inspect:users-table` | — |

---

## Files to copy to your Laravel project

| Source file (in this repo) | Destination (on Laravel backend) |
|----------------------------|-----------------------------------|
| `docs/bi-dashboard-controller-fixed.php` | `app/Http/Controllers/Api/BiDashboardController.php` |
| `docs/UserStatsController.php` | `app/Http/Controllers/Api/V1/Admin/UserStatsController.php` |
| `docs/inspect-users-table.php` | `app/Console/Commands/InspectUsersTable.php` |

---

## Step 1 — Inspect the users table schema

```bash
# Copy the inspect command
cp docs/inspect-users-table.php app/Console/Commands/InspectUsersTable.php

# Check critical columns
php artisan inspect:users-table --check
```

Expected output:
```
✅ Present columns (9/9):
id, role, department_id, university_id, is_premium, is_active, last_activity_at, registration_source, created_at
```

If any columns are **missing**, the controller queries may need adjustment. The most common missing columns are:
- `department_id` — needed for `buildTopDepartments()` and `buildUserDistribution()`
- `last_activity_at` — needed for `active_users` calculation
- `registration_source` — needed for marketing channel analysis

**If a column is missing**, the try/catch blocks in the controller will gracefully return `[]` instead of crashing, but you'll want to add the column or adjust the query.

---

## Step 2 — Deploy the corrected BiDashboardController

```bash
cp docs/bi-dashboard-controller-fixed.php app/Http/Controllers/Api/BiDashboardController.php
```

### One-time schema check

The controller references `subscriptions.end_date`. Your deployed schema may use `expires_at` instead. To check:

```bash
# Use the command we already deployed
php artisan inspect:users-table --table=subscriptions
```

If the column is `expires_at`, search-and-replace in the controller:

```bash
# On the copied file — replaces both SQL and PHP references
sed -i 's/subscriptions\.end_date/subscriptions.expires_at/g' app/Http/Controllers/Api/BiDashboardController.php
```

> Only `subscriptions.end_date` (table-qualified) is used in the controller. If you also have bare `end_date` references, add: `sed -i "s/'end_date'/'expires_at'/g" app/Http/Controllers/Api/BiDashboardController.php`

---

## Step 3 — Create the new UserStatsController

```bash
# Create the directory if it doesn't exist
mkdir -p app/Http/Controllers/Api/V1/Admin

# Copy the controller
cp docs/UserStatsController.php app/Http/Controllers/Api/V1/Admin/UserStatsController.php
```

---

## Step 4 — Register routes in `routes/api.php`

Add these routes **inside the `api/v1` route group** (usually inside `Route::prefix('v1')->group(...)`):

```php
use App\Http\Controllers\Api\BiDashboardController;
use App\Http\Controllers\Api\V1\Admin\UserStatsController;

// ── BI Dashboard (all analytics endpoints) ─────────────
Route::prefix('admin/bi/dashboard')->group(function () {
    Route::get('/{section}', [BiDashboardController::class, 'show'])
        ->whereIn('section', [
            'all', 'summary', 'top-exams', 'top-categories',
            'top-departments', 'users/distribution', 'users/universities',
            'revenue', 'marketing', 'users/directory',
        ]);
});

// ── User Stats (live user metrics for dashboard KPI cards) ─
Route::get('/admin/users/stats', [UserStatsController::class, 'index']);
```

### Sanctum auth middleware

Both routes **require Sanctum authentication**. If your route file uses a middleware group, make sure they're inside it:

```php
Route::middleware('auth:sanctum')->group(function () {
    // ── BI Dashboard ────────────────────────────
    Route::prefix('admin/bi/dashboard')->group(function () {
        Route::get('/{section}', [BiDashboardController::class, 'show'])
            ->whereIn('section', ['all', 'summary', 'top-exams', 'top-categories',
                'top-departments', 'users/distribution', 'users/universities',
                'revenue', 'marketing', 'users/directory']);
    });

    // ── User Stats ──────────────────────────────
    Route::get('/admin/users/stats', [UserStatsController::class, 'index']);

    // other authenticated routes...
});
```

> **Note**: The proxy (`src/app/api/[...path]/route.ts`) has `/login`, `/register`, `/user`, `/logout` in `PUBLIC_ROUTES`. The BI dashboard and users/stats routes are **not** in `PUBLIC_ROUTES` — the proxy requires a Bearer token to forward the request. This is correct. The frontend always sends `Authorization: Bearer <token>` via `fetchApi()`.

---

## Step 5 — Clear the cache

```bash
php artisan cache:clear
```

Without this, the old BI dashboard data may still be served from the Laravel cache for up to 5 minutes.

---

## Step 6 — Verify

Test each endpoint with a valid Sanctum token:

```bash
# Replace <token> with an actual Sanctum token
TOKEN="your-sanctum-token-here"

# Summary
curl -H "Authorization: Bearer $TOKEN" \
  "https://your-backend.com/api/v1/admin/bi/dashboard/summary"

# Top departments (was returning 500)
curl -H "Authorization: Bearer $TOKEN" \
  "https://your-backend.com/api/v1/admin/bi/dashboard/top-departments"

# User distribution (was returning 500)
curl -H "Authorization: Bearer $TOKEN" \
  "https://your-backend.com/api/v1/admin/bi/dashboard/users/distribution"

# User stats (was returning 401 — NEW endpoint)
curl -H "Authorization: Bearer $TOKEN" \
  "https://your-backend.com/api/v1/admin/users/stats"
```

Each should return `{ success: true, data: { ... } }` with a 200 status.

> Append `| jq .` to any command if `jq` is installed on the server — it pretty-prints the JSON output. The commands work without it.

---

## Troubleshooting

### Endpoint returns 401
- Verify the Sanctum token is valid: `php artisan auth:check`
- Ensure the route is inside the `auth:sanctum` middleware group
- Check that the frontend is sending `Authorization: Bearer <token>` in the request headers

### Endpoint returns 500
- Run `php artisan inspect:users-table --check` to verify critical columns exist
- If the error is in `buildTopDepartments()` or `buildUserDistribution()`, check that the `department_id` column exists on the `users` table
- Check Laravel logs: `tail -f storage/logs/laravel.log`

### Data looks wrong (MRR = 0)
- Verify the `subscriptions` table has `end_date` (or `expires_at`) column
- Verify active subscriptions exist: `SELECT COUNT(*) FROM subscriptions WHERE status = 'active'`
- If the column is `expires_at`, run the sed command from Step 2

---

## What changes on the frontend

Once the backend is fixed:

1. **The auto-logout loop** (post-login cooldown fix is already in place as a safety net) — the 401s from `/admin/users/stats` will stop, so `handleAuthError` won't accumulate errors
2. **The top-departments and user-distribution charts** will show real data instead of empty fallback lists
3. **MRR, Pending Revenue, and Next Month Projection** — the "Estimated" badges will disappear once the backend returns correct values
4. **The BI dashboard BI endpoints** will return 200 instead of 500, so the frontend's `fetchBiOrFallback` will hit the fast path (BI endpoint) instead of the slow fallback path

The frontend is already designed to handle both cases — it will seamlessly switch from fallback to real data once the backend is fixed.
