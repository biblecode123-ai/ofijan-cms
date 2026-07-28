# Promoter Management & Commission System — Backend API

## Overview

This document defines all backend API endpoints required for the Promoter Management & Commission System.
The frontend (Next.js) already has complete UI pages and hooks that consume these endpoints.

---

## 1. Application Endpoints

### `POST /api/v1/promoter/apply`
Submit a promoter application.

**Request:**
```json
{
  "full_name": "string",
  "phone": "string",
  "email": "string",
  "country": "string",
  "city": "string",
  "social_media_links": { "telegram": "...", "whatsapp": "..." },
  "marketing_experience": "string (optional)",
  "reason": "string",
  "payment_method": "bank_transfer|mobile_money",
  "payment_email": "string (optional)",
  "payment_phone": "string (optional)",
  "additional_notes": "string (optional)"
}
```

**Response:** `{ success: true, data: { id, status: "pending", ... } }`

### `GET /api/v1/promoter/application-status`
Returns the current user's application status (`none | pending | approved | rejected | suspended`).

### `GET /api/v1/promoter/application`
Returns the current user's full application details (if exists).

---

## 2. Admin Promoter Management

### `GET /api/v1/admin/promoters?page=&per_page=&status=&q=`
Paginated list of all promoters/applications.

**Query params:**
- `status` = `all | active | pending | suspended | rejected`
- `q` = search by name/email/code
- `page` (default 1), `per_page` (default 20)

**Response:** `{ success: true, data: [...], meta: { current_page, last_page, total, per_page } }`

### `GET /api/v1/admin/promoters?action=analytics`
KPI summary for admin dashboard.

**Response:**
```json
{
  "success": true,
  "data": {
    "total_promoters": 45,
    "active_promoters": 30,
    "pending_approvals": 5,
    "suspended_count": 3,
    "total_earned": 150000,
    "total_paid": 75000,
    "pending_commissions": 25000,
    "monthly_growth": 12.5,
    "total_referrals": 1200,
    "premium_conversions": 300,
    "commission_distribution": {
      "referral": { "count": 800, "total": 40000 },
      "premium": { "count": 300, "total": 90000 },
      "ad_revenue": { "count": 200, "total": 20000 }
    }
  }
}
```

### `GET /api/v1/admin/promoters?action=commissions&status=`
Paginated list of all commissions across all promoters.

### `GET /api/v1/admin/promoters?action=withdrawals&status=`
Paginated list of all withdrawal requests across all promoters.

### `POST /api/v1/admin/promoters/{id}?action=approve-application`
Approve a pending promoter application.
- Sets role to `promoter`
- Generates unique referral code
- Generates referral link
- Creates wallet
- Sends notification to user

### `POST /api/v1/admin/promoters/{id}?action=reject-application`
Reject with reason. Body: `{ "reason": "string" }`

### `POST /api/v1/admin/promoters/{id}?action=activate`
Activate a suspended promoter.

### `POST /api/v1/admin/promoters/{id}?action=suspend`
Suspend an active promoter.

### `PUT /api/v1/admin/promoters/{id}`
Update promoter profile/details.

---

## 3. Commission Endpoints

### `GET /api/v1/admin/promoters/commissions?status=&page=&per_page=`
List all commissions (admin view).

### `POST /api/v1/admin/promoters/commissions/{id}?action=approve`
Approve a pending commission.

### `POST /api/v1/admin/promoters/commissions/{id}?action=reject`
Reject a commission.

### `POST /api/v1/admin/promoters/commissions/{id}?action=mark-paid`
Mark commission as paid.

### `GET /api/v1/promoter/dashboard/commissions?page=&per_page=&status=&type=`
Promoter's own commission history.

---

## 4. Withdrawal Endpoints

### `POST /api/v1/promoter/withdrawals/request`
Promoter requests a withdrawal.

**Request:**
```json
{
  "amount": 5000,
  "payment_method": "bank_transfer",
  "account_details": { "bank": "CBE", "account_number": "100013456789", "account_name": "..." },
  "notes": "string (optional)"
}
```

### `GET /api/v1/promoter/withdrawals?page=&per_page=&status=`
Promoter's own withdrawal history.

### `GET /api/v1/admin/promoters/withdrawals?status=&page=&per_page=`
Admin view of all withdrawal requests.

### `POST /api/v1/admin/promoters/withdrawals/{id}?action=approve`
Approve withdrawal — moves amount from approved to processing.

### `POST /api/v1/admin/promoters/withdrawals/{id}?action=reject`
Reject with reason. Body: `{ "reason": "string" }`

### `POST /api/v1/admin/promoters/withdrawals/{id}?action=mark-paid`
Mark as paid — records transaction reference, moves to paid status.

---

## 5. Wallet Endpoints

### `GET /api/v1/promoter/wallet`
Returns promoter's wallet summary.

**Response:**
```json
{
  "success": true,
  "data": {
    "balance": { "pending": 5000, "approved": 12000, "paid": 30000 },
    "lifetime_earned": 50000,
    "lifetime_withdrawn": 30000
  }
}
```

### `GET /api/v1/promoter/wallet/transactions?page=&per_page=`
Paginated transaction history with type (`commission | withdrawal | adjustment`).

---

## 6. Promoter Dashboard Endpoints

### `GET /api/v1/promoter/dashboard/all`
Aggregated metrics for the promoter dashboard.

**Response:**
```json
{
  "success": true,
  "data": {
    "summary": {
      "promoter": { "id": "1", "code": "PROM12345", "status": "active", "commission_rate": 40 },
      "total_clicks": 1500,
      "total_registrations": 200,
      "converted_users": 180,
      "total_revenue": 500000,
      "total_commission": 200000,
      "pending_commission": 25000,
      "registration_trend": [{ "month": "2026-01", "label": "Jan", "count": 30 }]
    },
    "referrals": {
      "total_clicks": 1500, "total_visitors": 800, "registered_users": 200,
      "premium_users": 50, "conversion_rate": 25, "premium_conversion_rate": 25,
      "click_trend": [], "registration_trend": []
    },
    "revenue": {
      "commission_rate": 40, "generated_revenue": 500000, "earned_commission": 200000,
      "pending_payment": 25000, "approved_balance": 120000, "paid_amount": 55000,
      "monthly_earnings": [], "total_commissions_count": 45
    },
    "performance": {
      "total_clicks": 1500, "total_registrations": 200, "premium_users": 50,
      "conversion_rate": 25, "premium_conversion_rate": 25, "revenue_per_user": 2500,
      "total_revenue": 500000,
      "by_source": [{ "source": "telegram", "total_users": 100, "premium_users": 25, "conversion_rate": 25 }]
    }
  }
}
```

### `GET /api/v1/promoter/dashboard/summary`
### `GET /api/v1/promoter/dashboard/referrals`
### `GET /api/v1/promoter/dashboard/users?page=&per_page=&q=&subscription=`
### `GET /api/v1/promoter/dashboard/revenue`
### `GET /api/v1/promoter/dashboard/performance`

---

## 7. Referral Links

### `GET /api/v1/affiliate/links`
Returns promoter's referral links.

### `POST /api/v1/affiliate/links`
Create a new referral link. Body: `{ "campaign": "string (optional)" }`

### `GET /api/v1/affiliate/links/{id}/qr`
Returns QR code image for a referral link.

---

## 8. Settings (Admin)

### `GET /api/v1/admin/promoters/settings`
Get commission/RPM settings.

### `PUT /api/v1/admin/promoters/settings`
Update commission/RPM settings.

```json
{
  "free_commission_percentage": 30,
  "premium_commission_percentage": 40,
  "min_withdrawal_amount": 500,
  "max_withdrawal_amount": 100000,
  "payment_methods": ["bank_transfer", "mobile_money"],
  "auto_approve_withdrawals": false,
  "rpm_value": null
}
```

---

## 9. Commission Calculation Engine (Backend)

### Free User Commission
```
Ad Revenue = (Ad Impressions / 1000) × RPM
Commission = Ad Revenue × 30%
```

### Premium User Commission
```
Commission = Premium Price × 40%
```
Stop ad revenue calculations for this user immediately.

### Ledger Record
Every commission creates an immutable record:
```json
{
  "user_id": "...",
  "promoter_id": "...",
  "referral_id": "...",
  "commission_type": "ad_revenue | premium | bonus",
  "amount": 500,
  "currency": "ETB",
  "source": "user_123_premium_purchase",
  "status": "pending | approved | paid | cancelled",
  "calculation_details": { "base_amount": 1250, "percentage": 40 },
  "created_at": "..."
}
```

---

## 10. Database Schema (Laravel Migrations)

### `promoters` table
- `id`, `user_id` (FK), `referral_code` (unique), `status` (enum), `payment_method`, `payment_email`, `payment_phone`, `payout_details` (JSON), `notes`, `rejection_reason`, `approved_at`, `approved_by` (FK users), `created_at`, `updated_at`

### `promoter_applications` table (if separate from promoters)
- `id`, `user_id`, `full_name`, `phone`, `email`, `country`, `city`, `social_media_links` (JSON), `marketing_experience`, `reason`, `payment_method`, `payment_email`, `payment_phone`, `additional_notes`, `status`, `reviewed_by`, `review_notes`, `submitted_at`, `reviewed_at`

### `referrals` table
- `id`, `promoter_id` (FK), `referred_user_id` (FK, unique), `referral_link_id` (FK), `campaign`, `source`, `clicked_at`, `registered_at`, `created_at`

### `commissions` table
- `id`, `promoter_id`, `referral_id` (FK), `user_id` (FK), `type` (enum), `amount`, `currency`, `percentage`, `base_amount`, `source` (text), `status` (enum), `description`, `paid_at`, `transaction_reference`, `created_at`, `updated_at`

### `promoter_wallets` table
- `id`, `promoter_id` (FK, unique), `pending_balance`, `approved_balance`, `paid_balance`, `lifetime_earned`, `lifetime_withdrawn`, `created_at`, `updated_at`

### `wallet_transactions` table
- `id`, `promoter_id`, `type` (enum: commission/withdrawal/adjustment), `amount`, `balance_before`, `balance_after`, `reference_type`, `reference_id`, `description`, `created_at`

### `withdrawals` table
- `id`, `promoter_id`, `amount`, `fee`, `net_amount`, `payment_method`, `account_details` (JSON), `status` (enum), `transaction_reference`, `processed_by`, `processed_at`, `notes`, `rejection_reason`, `created_at`, `updated_at`

### `promoter_settings` table (singleton)
- `id`, `free_commission_percentage` (default 30), `premium_commission_percentage` (default 40), `min_withdrawal_amount`, `max_withdrawal_amount`, `payment_methods` (JSON), `auto_approve_withdrawals` (bool), `rpm_value` (nullable), `created_at`, `updated_at`

---

## 11. Referral Code & Link Generation

- Code format: `PROM` + random alphanumeric (e.g. `PROMX7K2M9`)
- Link: `https://ofijan.com/register?ref={CODE}`
- QR: Generate from QR module using the referral URL
- Guarantee uniqueness via DB unique constraint + retry on collision
