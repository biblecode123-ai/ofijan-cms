# Telegram Scheduled Posting Automation — Production Deployment Guide

## Overview

The Telegram Automation module for **Ofijan Exams** enables administrators to schedule announcements and quiz polls for automatic publishing to Telegram channels/groups. This guide outlines the system architecture, root causes identified during the audit, production cron configuration, queue/locking safeguards, and end-to-end verification steps.

---

## 1. Root Cause Summary (Audit Findings)

1. **Missing Post Execution in Cron Route Handler**:
   - `src/app/api/cron/telegram-quiz/route.ts` previously only looped through departments with `daily_quiz_enabled`. Scheduled posts (`telegram_posts` / `telegram-campaigns`) were never claimed, evaluated, or dispatched.
2. **502 Proxy Crash on Post Endpoints**:
   - `src/app/api/[...path]/route.ts` declared `/admin/telegram/posts` as an internal route without forwarding to Laravel, but lacked the implementation, causing requests to fall through to `https://2019api.ofijan.com` which returned a 200 HTML documentation page, triggering an internal `502 Bad Gateway` error.
3. **Vercel Cron Schedule Limitation**:
   - `vercel.json` was set to `"0 5 * * *"`, which executed only once per day at 05:00 UTC (08:00 East Africa Time). Scheduled posts configured for any other hour or minute were never triggered.
4. **Missing Creation Workflow on Settings Page**:
   - `/admin/settings/telegram` rendered a read-only posts table without a creation modal or actions, while `/admin/telegram` had an unassigned `onAdd={() => {}}` callback.

---

## 1b. December 2026 audit: daily quiz fixes

| Problem | Effect | Fix |
| --- | --- | --- |
| Send window was ±30 minutes, guarded only by memory | Posted up to 30 min early; with a per-minute cron, new questions were posted every minute for up to an hour, and again after every restart | Due only at or after the send time (catch-up up to 3 h); one batch per department per local day, recorded on disk (`.telegram-dispatch-log.json`) |
| No question rotation | The same questions could repeat day after day | Unsent questions go first, then the least recently sent; never repeats within a day |
| Cron's `Authorization: Bearer CRON_SECRET` forwarded to Laravel | Backend rejected it, so live department settings weren't loaded | Backend calls use the saved admin token or `ADMIN_API_TOKEN` |
| Endpoint open when `CRON_SECRET` unset | Anyone could trigger `?force=1&chat_id=...` | Without a secret in production, manual options return 403 |
| Chat-ID fallback stopped after the first ID | `-100…` variants were never tried | Every variant is tried |
| `is_correct: "0"` counted as correct | Wrong answer could be marked correct | Only `true`/`1`/`"1"`/`"true"` count |
| Poll question could exceed 300 characters | Poll rejected | Long questions go as a text message with the answer in a spoiler |
| Scheduled posts in memory only; fake demo posts seeded | Scheduled posts lost on restart; demo post sent to a fake chat | Saved to `.telegram-posts-cache.json`; no demo seeding |
| Backend defaults overrode admin edits | Send time / questions per day changes looked ignored | Settings saved in the CMS win; save reports whether the backend copy synced |
| No overlap lock | Two runs could post at once | File lock `.telegram-cron.lock` |
| Up to 50 questions/day | Telegram limits groups to ~20 messages/min | Max 20/day, 3.5 s apart |

### Required environment variables (cPanel → Setup Node.js App)

- `CRON_SECRET` — long random string; the cron job must send it.
- `TELEGRAM_BOT_TOKEN` — fallback if the backend has no token.
- `ADMIN_API_TOKEN` — a Laravel admin token the scheduler uses to read departments and questions.
- `TELEGRAM_DATA_DIR` *(optional)* — a folder outside the deploy directory (e.g. `/home/USER/ofijan-data`) so the delivery log and scheduled posts survive redeploys.

### cPanel cron job (every minute)

```bash
* * * * * curl -s -H "Authorization: Bearer YOUR_CRON_SECRET" "https://cms.ofijan.com/api/cron/telegram-quiz" > /dev/null 2>&1
```

The site is deployed with cPanel (`.cpanel.yml`), so the `vercel.json` cron does nothing there.

---

## 2. Architecture & Production Safeguards

### State Machine
Scheduled posts transition through 6 strictly managed states:
`draft` ➔ `scheduled` ➔ `processing` ➔ `published` (or `failed` / `canceled`)

### Concurrency & Deduplication Safeguards
1. **Atomic Locking**: Before dispatching, the scheduler atomically claims due posts using `claimDuePosts(now)` and transitions them to `processing` state. Concurrent workers cannot claim the same post.
2. **Invocation Guard**: In-memory and per-request deduplication sets prevent any repeated message transmission within the same scheduler minute.
3. **Idempotency & Message Tracking**: Successful dispatches record the Telegram `message_id` and ISO timestamp (`published_at`). A post with status `published` is never re-evaluated.
4. **Error Classification & Exponential Backoff**:
   - **Permanent Errors** (e.g., `400 Bad Request: chat not found`, `401 Unauthorized`, `Bot was blocked`): Immediately marked as `failed` with the error description. No automated retry loops that could hammer the Telegram API.
   - **Transient Errors** (e.g., `429 Too Many Requests`, network timeouts): Kept as `scheduled` with exponential backoff (`next_retry_at = now + 2^retries * 60s`) up to 3 attempts.

### Timezone Handling
- System timezone is `Africa/Addis_Ababa` (UTC+3, East Africa Time).
- All scheduled times are parsed and normalized to UTC epoch timestamps (`Date.getTime()`).
- Comparisons are performed strictly in UTC epoch milliseconds (`currentTimeMs >= scheduledTimeMs`) to prevent double-conversion errors.

---

## 3. Production Deployment & Scheduler Triggers

### A. Vercel Hosting (Recommended & Configured)
In `vercel.json`, the cron is configured to execute every minute:

```json
{
  "crons": [
    {
      "path": "/api/cron/telegram-quiz",
      "schedule": "* * * * *"
    }
  ]
}
```

#### Security Protection (`CRON_SECRET`):
In Vercel Project Settings > Environment Variables, set:
- `CRON_SECRET`: `<a-secure-random-token>`
- `TELEGRAM_BOT_TOKEN`: `<your-telegram-bot-token>`

Vercel automatically passes `Authorization: Bearer <CRON_SECRET>` with each cron request.

---

### B. cPanel / Linux Server Crontab (Alternative / Self-Hosted)
If the application is hosted on cPanel or a VPS, configure the system crontab to call the cron endpoint every minute.

#### Step 1: Open Terminal or cPanel Cron Jobs
In cPanel, navigate to **Cron Jobs** > **Add New Cron Job**.

#### Step 2: Set Frequency
Select **Every Minute** (`* * * * *`).

#### Step 3: Command
```bash
* * * * * curl -s -X GET "https://cms.ofijan.com/api/cron/telegram-quiz" -H "Authorization: Bearer YOUR_CRON_SECRET" > /dev/null 2>&1
```

*Replace `https://cms.ofijan.com` with your production domain, and `YOUR_CRON_SECRET` with the configured secret.*

#### Alternative via PHP CLI (if running Laravel scheduler directly):
```bash
* * * * * cd /home/username/public_html && php artisan schedule:run >> /dev/null 2>&1
```

---

## 4. Database Migrations (Laravel Backend)

For the Laravel API backend, deploy the migration and controller provided in `docs/`:

1. Copy `docs/migrations/2026_10_13_000001_create_telegram_posts_table.php` to your Laravel `database/migrations/` directory.
2. Run migration:
   ```bash
   php artisan migrate
   ```
3. Copy `docs/TelegramPostsController.php` to `app/Http/Controllers/Admin/TelegramPostsController.php`.
4. Register the routes in `routes/api.php`:
   ```php
   Route::prefix('v1/admin/telegram')->middleware(['auth:sanctum', 'admin'])->group(function () {
       Route::get('posts', [TelegramPostsController::class, 'index']);
       Route::post('posts', [TelegramPostsController::class, 'store']);
       Route::put('posts/{id}', [TelegramPostsController::class, 'update']);
       Route::delete('posts/{id}', [TelegramPostsController::class, 'destroy']);
       Route::post('posts/{id}/cancel', [TelegramPostsController::class, 'cancel']);
       Route::post('posts/{id}/retry', [TelegramPostsController::class, 'retry']);
       Route::post('posts/{id}/publish-now', [TelegramPostsController::class, 'publishNow']);
   });
   ```

---

## 5. End-to-End Verification Steps

### Step 1: Create a Scheduled Post
1. Open `/admin/settings/telegram` in your browser.
2. Click **Channel Quiz Posts** tab.
3. Click **+ New Scheduled Post**.
4. Enter:
   - **Title**: `Test Scheduled Broadcast`
   - **Telegram Chat ID**: `-100...` or `@channel`
   - **Post Type**: `Quiz Poll` or `Text / Announcement`
   - **Scheduled Date & Time**: Set 2 minutes into the future.
5. Click **Save & Schedule**.

### Step 2: Verify Persistent State
The post will appear in the table with a blue **Scheduled** badge showing the target chat ID and scheduled date.

### Step 3: Automated Execution
When the clock reaches the scheduled time, the minute cron triggers `/api/cron/telegram-quiz`:
- The post is claimed atomically.
- The Telegram API receives the post.
- The status updates to **Published** with the actual publication timestamp and Telegram Message ID.

### Step 4: Verify Failure Recovery
If a post fails (e.g. invalid chat ID):
- It is marked as **Failed** with the error message displayed in the admin panel.
- An administrator can click **Retry** or edit the channel ID to re-queue it.
