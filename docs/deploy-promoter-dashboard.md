# Deploy: Promoter Dashboard Backend (fixes `GET /api/v1/promoter/dashboard/all` → 500)

## 1. Investigation findings (July 31, 2026)

Live probes against `https://ofijan.barakaagroplc.com/api/v1`:

| Request | Result | Meaning |
|---|---|---|
| `GET /promoter/dashboard/all` (no token) | **401** | Route exists, auth middleware applied |
| `GET /promoter/dashboard/all` (fake token) | **401** | Auth rejects before reaching controller |
| `GET /promoter/dashboard/all` (real promoter token) | **500** | Auth passes → **the controller itself throws** |
| `GET /promoter/dashboard` (no token) | 200 | Existing public stub / non-auth-gated route |
| `GET /promoter/links` (no token) | 200 | Public page endpoint |

**Root cause:** the aggregated dashboard endpoint is wired to a controller method
that queries the `promoters` / `referrals` / `commissions` / `promoter_wallets`
tables, but those tables (or the controller) are **not deployed**. A valid
promoter token gets past `auth:sanctum`, the method runs, and the first SQL
reference to a missing table throws `SQLSTATE[42S02]` → Laravel 500.

The frontend (this repo) already consumes the endpoint via
`usePromoterAllMetrics()` → `/promoter/dashboard/all` and renders an empty
onboarding state when the backend is unavailable. This change deploys the real
backend so the dashboard shows live data.

## 2. Files to deploy

| Local file (this repo, `docs/`) | Target path (Laravel backend) |
|---|---|
| `docs/PromoterDashboardController.php` | `app/Http/Controllers/Api/V1/PromoterDashboardController.php` |
| `docs/migrations/2026_07_31_000001_create_promoters_table.php` | `database/migrations/..._create_promoters_table.php` |
| `docs/migrations/2026_07_31_000002_create_referrals_table.php` | `database/migrations/..._create_referrals_table.php` |
| `docs/migrations/2026_07_31_000003_create_commissions_table.php` | `database/migrations/..._create_commissions_table.php` |
| `docs/migrations/2026_07_31_000004_create_promoter_wallets_table.php` | `database/migrations/..._create_promoter_wallets_table.php` |
| `docs/migrations/2026_07_31_000005_create_referral_clicks_and_promoter_withdrawals_tables.php` | `database/migrations/..._create_referral_clicks_and_promoter_withdrawals_tables.php` |

## 3. Schema conflict check (IMPORTANT)

`REFERRALS_DATABASE_SCHEMA.md` documents a points-based gamification
`referrals` table (`referrer_id`, `points_awarded`, …). **Check whether that
table already exists before running the `referrals` migration:**

```bash
php artisan tinker --execute="dump(Schema::hasTable('referrals'));"
```

- **False** → run all migrations as-is:
  ```bash
  php artisan migrate
  ```
- **True** → the points table is deployed. Do **not** run
  `..._create_referrals_table.php`; instead add the promoter columns:

  ```bash
  php artisan migrate --path=database/migrations/..._create_promoters_table.php
  php artisan migrate --path=database/migrations/..._create_commissions_table.php
  php artisan migrate --path=database/migrations/..._create_promoter_wallets_table.php
  php artisan migrate --path=database/migrations/..._create_referral_clicks_and_promoter_withdrawals_tables.php
  ```

  then run this ALTER:

  ```sql
  ALTER TABLE referrals
    ADD COLUMN promoter_id INT UNSIGNED NULL AFTER id,
    ADD COLUMN referral_code VARCHAR(32) NULL,
    ADD COLUMN source VARCHAR(50) NULL,
    ADD COLUMN campaign VARCHAR(100) NULL,
    ADD COLUMN revenue_generated DECIMAL(12,2) NOT NULL DEFAULT 0,
    ADD COLUMN commission_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    ADD COLUMN is_premium BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN converted_at TIMESTAMP NULL,
    ADD INDEX idx_promoter (promoter_id),
    ADD INDEX idx_status (status);
  ```
  (The dashboard controller reads `promoter_id`, `status`, `source`,
  `revenue_generated`, `commission_amount`, `is_premium`, `created_at`.)

## 4. Routes (add to `routes/api.php`)

```php
use App\Http\Controllers\Api\V1\PromoterDashboardController;

Route::prefix('promoter')->middleware('auth:sanctum')->group(function () {
    Route::get('/dashboard', [PromoterDashboardController::class, 'show']);
    Route::get('/dashboard/{section}', [PromoterDashboardController::class, 'show'])
        ->whereIn('section', [
            'all', 'summary', 'referrals', 'revenue', 'performance', 'users', 'commissions',
        ]);
});
```

Also **gate the existing bare `/promoter/dashboard` route** — the probe shows it
returns 200 unauthenticated today. Point it at this controller (the `show`
defaults to the `all` section) inside the `auth:sanctum` group so promoter data
is never public. Same for `/promoter/links` and `/promoter/commissions` if they
are serving promoter data publicly.

## 5. Data model (what the queries expect)

- `promoters`: `id`, `user_id` (unique FK → users), `code` (unique referral
  code, e.g. `PROM-7K2M9`), `commission_rate`, `status`
  (`active|pending|suspended|inactive`), `approved_by`, `approved_at`.
- `referrals`: `id`, `promoter_id` (FK → promoters), `referred_user_id`,
  `referral_code`, `status` (`pending|completed|cancelled`), `source`,
  `campaign`, `revenue_generated`, `commission_amount`, `is_premium`,
  `converted_at`, `created_at`.
- `commissions`: `id`, `promoter_id`, `referral_id`, `user_id`, `type`
  (`signup|premium_conversion|recurring`), `amount`, `revenue_amount`,
  `commission_percentage`, `status` (`pending|approved|paid|cancelled`),
  `description`, `approved_at`, `paid_at`, `created_at`.
- `promoter_wallets`: `id`, `promoter_id` (unique), `balance`,
  `pending_balance`, `total_earned`, `total_withdrawn`.
- `referral_clicks`: `id`, `promoter_id`, `referral_id`, `click_ip`,
  `user_agent`, `converted`, `converted_user_id`, `created_at`.
- `promoter_withdrawals`: `id`, `promoter_id`, `amount`, `status`, `transaction_reference`, `bank_details`.

## 6. Wiring dependencies (must work for real data to flow)

1. **Promoter creation** — when a user with role `promoter` is created
   (admin/users/create, admin/promoters/create, or the promoter application
   approval), insert a `promoters` row (`code` generated, `status` per the
   approval workflow) and a `promoter_wallets` row. If the admin flow already
   stores promoters elsewhere, add a small `PromoterService::ensureFor(User)`
   that creates the row on first dashboard hit (lazy-provisioning is the most
   forgiving option and covers promoters created before this deploy).
2. **Referral attribution** — the public registration flow must record a
   `referrals` row when a visitor signs up via `/register?ref=CODE`, and a
   `referral_clicks` row when a link is clicked. Without this, the dashboard
   shows zeros (but renders correctly).
3. **Commissions** — create a `commissions` row when a referred user makes a
   purchase / goes premium (or via the admin approval flow), and update the
   wallet. `revenue_generated`/`commission_amount` on the referral are the
   simplest source for the KPI cards.
4. **First-login password enforcement (must_change_password)** — the frontend
   now sends `must_change_password` on create and expects it back on login.
   The Laravel `UserController@store` must persist the flag and the login
   response must include it; `POST /users/{id}/change-password` must clear it,
   or promoters will be forced to reset on every login.

## 7. Response contract (matches `src/lib/hooks/use-promoter-dashboard.ts`)

Every section returns `{ success: true, message: "Success", data: {...} }`;
the frontend `fetchApi()` unwraps `.data`. `users` and `commissions` return the
flat paginated wrapper (`data`, `current_page`, `per_page`, `total`,
`last_page`, `meta`), which the frontend preserves.

Shapes are fully documented in the controller docblock. The controller is
defensive: every section builder is wrapped in try/catch and returns an empty
section shape on any error, so **the endpoint cannot 500 again** even if a
table is missing or a column name differs.

## 8. Verify after deploy

```bash
# No token → 401 (auth works)
curl -s -o /dev/null -w '%{http_code}\n' https://ofijan.barakaagroplc.com/api/v1/promoter/dashboard/all

# With a real promoter token → 200 + AllMetrics JSON
curl -s -H "Authorization: Bearer <PROMOTER_TOKEN>" \
  https://ofijan.barakaagroplc.com/api/v1/promoter/dashboard/all | head -c 600

# Sub-endpoints
curl -s -H "Authorization: Bearer <TOKEN>" \
  "https://ofijan.barakaagroplc.com/api/v1/promoter/dashboard/users?page=1&per_page=20"
curl -s -H "Authorization: Bearer <TOKEN>" \
  "https://ofijan.barakaagroplc.com/api/v1/promoter/dashboard/commissions?page=1&per_page=20"
```

Expected `all` response skeleton:

```json
{
  "success": true,
  "message": "Success",
  "data": {
    "summary": { "promoter": { "id": "1", "code": "PROM-7K2M9", "status": "active", "commission_rate": 10 },
                 "total_clicks": 0, "total_registrations": 0, "converted_users": 0,
                 "total_revenue": 0, "total_commission": 0, "pending_commission": 0,
                 "registration_trend": [ { "month": "2026-02", "label": "Feb", "count": 0 }, ... ] },
    "referrals": { "total_clicks": 0, "total_visitors": 0, "registered_users": 0,
                   "premium_users": 0, "conversion_rate": 0, "premium_conversion_rate": 0,
                   "click_trend": [...], "registration_trend": [...] },
    "revenue": { "commission_rate": 10, "generated_revenue": 0, "earned_commission": 0,
                 "pending_payment": 0, "approved_balance": 0, "paid_amount": 0,
                 "monthly_earnings": [...], "total_commissions_count": 0 },
    "performance": { "total_clicks": 0, "total_registrations": 0, "premium_users": 0,
                     "conversion_rate": 0, "premium_conversion_rate": 0,
                     "revenue_per_user": 0, "total_revenue": 0, "by_source": [] }
  }
}
```

Once verified, the frontend proxy's `GRACEFUL_FALLBACKS` entry for
`/promoter/dashboard/all` (in `src/app/api/[...path]/route.ts`) becomes a pure
safety net for future outages — it will no longer be hit in normal operation.
