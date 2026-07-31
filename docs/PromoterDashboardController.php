<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Promoter Dashboard Controller
 *
 * Provides aggregated dashboard data for authenticated promoter users.
 * This is the backend behind the frontend's `/promoter/dashboard/*` hooks
 * (src/lib/hooks/use-promoter-dashboard.ts).
 *
 * Routes (register in routes/api.php, inside the auth:sanctum group):
 *
 *   Route::prefix('promoter')->middleware('auth:sanctum')->group(function () {
 *       Route::get('/dashboard',            [PromoterDashboardController::class, 'show']);
 *       Route::get('/dashboard/{section}',  [PromoterDashboardController::class, 'show'])
 *           ->whereIn('section', ['all', 'summary', 'referrals', 'revenue',
 *                                 'performance', 'users', 'commissions']);
 *   });
 *
 * Expected response shapes (matched to frontend types in
 * use-promoter-dashboard.ts). Each section returns { success, message, data }
 * — the frontend fetchApi() unwraps `.data` automatically.
 *
 *   data (AllMetrics, GET /promoter/dashboard/all):
 *     summary:  { promoter: {id, code, status, commission_rate},
 *                 total_clicks, total_registrations, converted_users,
 *                 total_revenue, total_commission, pending_commission,
 *                 registration_trend: [{month, label, count}] }
 *     referrals:{ total_clicks, total_visitors, registered_users,
 *                 premium_users, conversion_rate, premium_conversion_rate,
 *                 click_trend: [...], registration_trend: [...] }
 *     revenue:  { commission_rate, generated_revenue, earned_commission,
 *                 pending_payment, approved_balance, paid_amount,
 *                 monthly_earnings: [{month, label, amount}],
 *                 total_commissions_count }
 *     performance:{ total_clicks, total_registrations, premium_users,
 *                 conversion_rate, premium_conversion_rate,
 *                 revenue_per_user, total_revenue,
 *                 by_source: [{source, total_users, premium_users, conversion_rate}] }
 *
 *   data (GET /promoter/dashboard/users)   — paginated ReferredUser[]
 *   data (GET /promoter/dashboard/commissions) — paginated CommissionItem[]
 *
 * SAFETY: Every section builder is wrapped in try/catch and returns an empty
 * section shape on failure, so a missing table or column can never turn this
 * endpoint into a 500 (the exact bug that previously took it down).
 */
class PromoterDashboardController extends Controller
{
    /**
     * Cache TTL in seconds (2 minutes).
     */
    protected int $cacheTtl = 120;

    /**
     * Dispatch to the appropriate builder based on the section name.
     */
    public function show(Request $request, string $section = 'all'): JsonResponse
    {
        $user = $request->user();

        // Promoter area: allow promoter + staff who may preview it.
        $allowed = ['promoter', 'admin', 'superadmin', 'administrator'];
        if (!$user || !in_array($user->role, $allowed, true)) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized. Promoter access required.',
            ], 403);
        }

        return match ($section) {
            'all'         => $this->all($request),
            'summary'     => $this->section($request, 'summary'),
            'referrals'   => $this->section($request, 'referrals'),
            'revenue'     => $this->section($request, 'revenue'),
            'performance' => $this->section($request, 'performance'),
            'users'       => $this->users($request),
            'commissions' => $this->commissions($request),
            default       => response()->json([
                'success' => false,
                'message' => "Unknown dashboard section: {$section}",
            ], 404),
        };
    }

    // ──────────────────────────────────────────────
    //  Aggregated — GET /promoter/dashboard/all
    // ──────────────────────────────────────────────

    protected function all(Request $request): JsonResponse
    {
        $user = $request->user();
        $promoter = $this->promoter($user);
        $key = 'promoter_dashboard_all_' . ($promoter->id ?? $user->id);

        $data = Cache::remember($key, $this->cacheTtl, function () use ($user) {
            return [
                'summary'     => $this->buildSummary($user),
                'referrals'   => $this->buildReferrals($user),
                'revenue'     => $this->buildRevenue($user),
                'performance' => $this->buildPerformance($user),
            ];
        });

        return $this->wrap($data);
    }

    protected function section(Request $request, string $section): JsonResponse
    {
        $user = $request->user();
        $promoter = $this->promoter($user);
        $key = "promoter_dashboard_{$section}_" . ($promoter->id ?? $user->id);

        $data = Cache::remember($key, $this->cacheTtl, function () use ($section, $user) {
            return match ($section) {
                'summary'     => $this->buildSummary($user),
                'referrals'   => $this->buildReferrals($user),
                'revenue'     => $this->buildRevenue($user),
                'performance' => $this->buildPerformance($user),
            };
        });

        return $this->wrap($data);
    }

    // ──────────────────────────────────────────────
    //  Summary — PromoterSummary
    // ──────────────────────────────────────────────

    protected function buildSummary(User $user): array
    {
        try {
            $promoter = $this->promoter($user);
            $promoterId = $promoter->id ?? null;

            $totalClicks = 0;
            try {
                $totalClicks = (int) DB::table('referral_clicks')
                    ->where('promoter_id', $promoterId)
                    ->count();
            } catch (\Throwable $e) { /* table missing — keep 0 */ }

            $referrals = collect();
            try {
                $referrals = DB::table('referrals')
                    ->where('promoter_id', $promoterId)
                    ->get();
            } catch (\Throwable $e) { /* table missing — keep empty */ }

            $pendingCommission = 0.0;
            try {
                $pendingCommission = (float) DB::table('commissions')
                    ->where('promoter_id', $promoterId)
                    ->where('status', 'pending')
                    ->sum('amount');
            } catch (\Throwable $e) { /* table missing — keep 0 */ }

            return [
                'promoter' => [
                    'id'              => (string) ($promoter->id ?? ''),
                    'code'            => (string) ($promoter->code ?? ''),
                    'status'          => (string) ($promoter->status ?? 'inactive'),
                    'commission_rate' => isset($promoter->commission_rate)
                        ? (float) $promoter->commission_rate
                        : null,
                ],
                'total_clicks'        => $totalClicks,
                'total_registrations' => $referrals->count(),
                'converted_users'     => $referrals
                    ->where('status', 'completed')
                    ->count(),
                'total_revenue'       => round((float) $referrals->sum('revenue_generated'), 2),
                'total_commission'    => round((float) $referrals->sum('commission_amount'), 2),
                'pending_commission'  => round($pendingCommission, 2),
                'registration_trend'  => $this->monthlyTrend(
                    'referrals', 'created_at', 'promoter_id', $promoterId, 6
                ),
            ];
        } catch (\Throwable $e) {
            return $this->emptySummary();
        }
    }

    // ──────────────────────────────────────────────
    //  Referrals — ReferralAnalytics
    // ──────────────────────────────────────────────

    protected function buildReferrals(User $user): array
    {
        try {
            $promoter = $this->promoter($user);
            $promoterId = $promoter->id ?? null;

            $totalClicks = 0;
            $totalVisitors = 0;
            try {
                $totalClicks = (int) DB::table('referral_clicks')
                    ->where('promoter_id', $promoterId)
                    ->count();
                $totalVisitors = (int) DB::table('referral_clicks')
                    ->where('promoter_id', $promoterId)
                    ->whereNotNull('click_ip')
                    ->distinct()
                    ->count('click_ip');
            } catch (\Throwable $e) { /* table missing */ }

            $referrals = collect();
            try {
                $referrals = DB::table('referrals')
                    ->where('promoter_id', $promoterId)
                    ->get();
            } catch (\Throwable $e) { /* table missing */ }

            $registeredUsers = $referrals->count();
            $premiumUsers = $referrals->where('is_premium', true)->count();

            $conversionRate = $totalClicks > 0
                ? round(($registeredUsers / $totalClicks) * 100, 1)
                : 0;
            $premiumConversionRate = $registeredUsers > 0
                ? round(($premiumUsers / $registeredUsers) * 100, 1)
                : 0;

            return [
                'total_clicks'           => $totalClicks,
                'total_visitors'         => $totalVisitors,
                'registered_users'       => $registeredUsers,
                'premium_users'          => $premiumUsers,
                'conversion_rate'        => $conversionRate,
                'premium_conversion_rate'=> $premiumConversionRate,
                'click_trend'            => $this->monthlyTrend(
                    'referral_clicks', 'created_at', 'promoter_id', $promoterId, 6
                ),
                'registration_trend'     => $this->monthlyTrend(
                    'referrals', 'created_at', 'promoter_id', $promoterId, 6
                ),
            ];
        } catch (\Throwable $e) {
            return $this->emptyReferrals();
        }
    }

    // ──────────────────────────────────────────────
    //  Revenue — RevenueAnalytics
    // ──────────────────────────────────────────────

    protected function buildRevenue(User $user): array
    {
        try {
            $promoter = $this->promoter($user);
            $promoterId = $promoter->id ?? null;
            $commissionRate = isset($promoter->commission_rate)
                ? (float) $promoter->commission_rate
                : 0;

            $generatedRevenue = 0.0;
            $earnedCommission = 0.0;
            try {
                $generatedRevenue = (float) DB::table('referrals')
                    ->where('promoter_id', $promoterId)
                    ->sum('revenue_generated');
            } catch (\Throwable $e) { /* table missing */ }

            $commissions = collect();
            try {
                $commissions = DB::table('commissions')
                    ->where('promoter_id', $promoterId)
                    ->get();
            } catch (\Throwable $e) { /* table missing */ }

            $active = $commissions->where('status', '!=', 'cancelled');
            $earnedCommission = (float) $active->sum('amount');

            return [
                'commission_rate'          => $commissionRate,
                'generated_revenue'        => round($generatedRevenue, 2),
                'earned_commission'        => round($earnedCommission, 2),
                'pending_payment'          => round((float) $commissions
                    ->where('status', 'pending')->sum('amount'), 2),
                'approved_balance'         => round((float) $commissions
                    ->where('status', 'approved')->sum('amount'), 2),
                'paid_amount'              => round((float) $commissions
                    ->where('status', 'paid')->sum('amount'), 2),
                'monthly_earnings'         => $this->monthlyTrend(
                    'commissions', 'created_at', 'promoter_id', $promoterId, 12, 'amount'
                ),
                'total_commissions_count'  => $commissions->count(),
            ];
        } catch (\Throwable $e) {
            return $this->emptyRevenue();
        }
    }

    // ──────────────────────────────────────────────
    //  Performance — PerformanceData
    // ──────────────────────────────────────────────

    protected function buildPerformance(User $user): array
    {
        try {
            $promoter = $this->promoter($user);
            $promoterId = $promoter->id ?? null;

            $referrals = collect();
            try {
                $referrals = DB::table('referrals')
                    ->where('promoter_id', $promoterId)
                    ->get();
            } catch (\Throwable $e) { /* table missing */ }

            $totalClicks = 0;
            try {
                $totalClicks = (int) DB::table('referral_clicks')
                    ->where('promoter_id', $promoterId)
                    ->count();
            } catch (\Throwable $e) { /* table missing */ }

            $registeredUsers = $referrals->count();
            $premiumUsers = $referrals->where('is_premium', true)->count();
            $convertedUsers = $referrals->where('status', 'completed')->count();
            $totalRevenue = (float) $referrals->sum('revenue_generated');

            $conversionRate = $totalClicks > 0
                ? round(($registeredUsers / $totalClicks) * 100, 1)
                : 0;
            $premiumConversionRate = $registeredUsers > 0
                ? round(($premiumUsers / $registeredUsers) * 100, 1)
                : 0;
            $revenuePerUser = $convertedUsers > 0
                ? round($totalRevenue / $convertedUsers, 2)
                : 0;

            // By source / campaign
            $bySource = $referrals
                ->groupBy(fn ($r) => $r->source ?: 'direct')
                ->map(function ($group, $source) {
                    $total = $group->count();
                    $premium = $group->where('is_premium', true)->count();
                    return [
                        'source'          => (string) $source,
                        'total_users'     => $total,
                        'premium_users'   => $premium,
                        'conversion_rate' => $total > 0
                            ? round(($premium / $total) * 100, 1)
                            : 0,
                    ];
                })
                ->values()
                ->all();

            return [
                'total_clicks'           => $totalClicks,
                'total_registrations'    => $registeredUsers,
                'premium_users'          => $premiumUsers,
                'conversion_rate'        => $conversionRate,
                'premium_conversion_rate'=> $premiumConversionRate,
                'revenue_per_user'       => $revenuePerUser,
                'total_revenue'          => round($totalRevenue, 2),
                'by_source'              => $bySource,
            ];
        } catch (\Throwable $e) {
            return $this->emptyPerformance();
        }
    }

    // ──────────────────────────────────────────────
    //  Users — paginated ReferredUser[]
    //  GET /promoter/dashboard/users?page=1&per_page=20&q=&status=
    // ──────────────────────────────────────────────

    protected function users(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            $promoter = $this->promoter($user);
            if (!$promoter) {
                return $this->wrapPaginated([], 1, 20, 0);
            }
            $promoterId = $promoter->id;

            $perPage = min(max((int) $request->input('per_page', 20), 1), 100);
            $page = max((int) $request->input('page', 1), 1);
            $q = (string) $request->input('q', '');
            $status = (string) $request->input('status', '');

            $query = DB::table('referrals')
                ->join('users as u', 'referrals.referred_user_id', '=', 'u.id')
                ->leftJoin('universities', 'u.university_id', '=', 'universities.id')
                ->leftJoin('departments', 'u.department_id', '=', 'departments.id')
                ->where('referrals.promoter_id', $promoterId)
                ->select([
                    'u.id',
                    'u.name',
                    'u.email',
                    'u.phone',
                    DB::raw('COALESCE(NULLIF(universities.name_en, \'\'), NULLIF(universities.name, \'\')) as university_name'),
                    DB::raw('departments.name as department'),
                    DB::raw('COALESCE(u.registration_date, u.created_at) as registration_date'),
                    DB::raw('CASE WHEN u.is_premium = 1 THEN \'premium\' ELSE \'free\' END as subscription_status'),
                    'u.is_active',
                    'referrals.revenue_generated',
                    'referrals.campaign',
                    'referrals.source',
                    'referrals.status as referral_status',
                ]);

            if ($q !== '') {
                $query->where(function ($sub) use ($q) {
                    $sub->where('u.name', 'like', "%{$q}%")
                        ->orWhere('u.email', 'like', "%{$q}%")
                        ->orWhere('u.phone', 'like', "%{$q}%");
                });
            }
            if ($status !== '') {
                $query->where('referrals.status', $status);
            }

            $total = (clone $query)->count();
            $rows = $query
                ->orderByDesc('u.created_at')
                ->offset(($page - 1) * $perPage)
                ->limit($perPage)
                ->get()
                ->map(fn ($r) => [
                    'id'                 => (int) $r->id,
                    'name'               => (string) ($r->name ?? ''),
                    'email'              => (string) ($r->email ?? ''),
                    'phone'              => $r->phone !== null ? (string) $r->phone : null,
                    'university'         => $r->university_name !== null ? (string) $r->university_name : null,
                    'university_name'    => $r->university_name !== null ? (string) $r->university_name : null,
                    'department'         => $r->department !== null ? (string) $r->department : null,
                    'registration_date'  => (string) ($r->registration_date ?? ''),
                    'subscription_status'=> (string) $r->subscription_status,
                    'is_active'          => (bool) $r->is_active,
                    'revenue_generated'  => round((float) $r->revenue_generated, 2),
                    'campaign'           => $r->campaign !== null ? (string) $r->campaign : null,
                    'source'             => $r->source !== null ? (string) $r->source : null,
                ])
                ->all();

            return $this->wrapPaginated($rows, $page, $perPage, $total);
        } catch (\Throwable $e) {
            return $this->wrapPaginated([], 1, (int) $request->input('per_page', 20), 0);
        }
    }

    // ──────────────────────────────────────────────
    //  Commissions — paginated CommissionItem[]
    //  GET /promoter/dashboard/commissions?page=1&per_page=20&status=&type=
    // ──────────────────────────────────────────────

    protected function commissions(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            $promoter = $this->promoter($user);
            if (!$promoter) {
                return $this->wrapPaginated([], 1, 20, 0);
            }
            $promoterId = $promoter->id;

            $perPage = min(max((int) $request->input('per_page', 20), 1), 100);
            $page = max((int) $request->input('page', 1), 1);
            $status = (string) $request->input('status', '');
            $type = (string) $request->input('type', '');

            $query = DB::table('commissions')
                ->leftJoin('users as u', 'commissions.user_id', '=', 'u.id')
                ->where('commissions.promoter_id', $promoterId)
                ->select([
                    'commissions.id',
                    'commissions.type',
                    'commissions.amount',
                    'commissions.commission_percentage',
                    'commissions.description',
                    'commissions.status',
                    'commissions.created_at',
                    'u.name as user_name',
                    'u.email as user_email',
                ]);

            if ($status !== '') {
                $query->where('commissions.status', $status);
            }
            if ($type !== '') {
                $query->where('commissions.type', $type);
            }

            $total = (clone $query)->count();
            $rows = $query
                ->orderByDesc('commissions.created_at')
                ->offset(($page - 1) * $perPage)
                ->limit($perPage)
                ->get()
                ->map(fn ($c) => [
                    'id'                   => (string) $c->id,
                    'type'                 => (string) $c->type,
                    'amount'               => round((float) $c->amount, 2),
                    'commission_percentage'=> $c->commission_percentage !== null
                        ? (float) $c->commission_percentage : null,
                    'description'          => $c->description !== null ? (string) $c->description : null,
                    'status'               => (string) $c->status,
                    'user_name'            => $c->user_name !== null ? (string) $c->user_name : null,
                    'user_email'           => $c->user_email !== null ? (string) $c->user_email : null,
                    'created_at'           => (string) ($c->created_at ?? ''),
                ])
                ->all();

            return $this->wrapPaginated($rows, $page, $perPage, $total);
        } catch (\Throwable $e) {
            return $this->wrapPaginated([], 1, (int) $request->input('per_page', 20), 0);
        }
    }

    // ──────────────────────────────────────────────
    //  Helpers
    // ──────────────────────────────────────────────

    /**
     * The promoter record for the given user (or null if not yet created).
     */
    protected function promoter(User $user): ?object
    {
        try {
            return DB::table('promoters')->where('user_id', $user->id)->first();
        } catch (\Throwable $e) {
            return null;
        }
    }

    /**
     * Build a [{month, label, count|amount}] series for the last N months.
     * Falls back to zeroed buckets when the target table is missing.
     */
    protected function monthlyTrend(
        string $table,
        string $column,
        string $promoterColumn,
        ?int $promoterId,
        int $months,
        string $valueKey = 'count'
    ): array {
        $buckets = collect(range($months - 1, 0))->mapWithKeys(function ($i) {
            $d = now()->subMonths($i);
            return [$d->format('Y-m') => [
                'month' => $d->format('Y-m'),
                'label' => $d->format('M'),
                'count' => 0,
                'amount'=> 0,
            ]];
        });

        try {
            $rows = DB::table($table)
                ->where($promoterColumn, $promoterId)
                ->where($column, '>=', now()->subMonths($months - 1)->startOfMonth())
                ->select(
                    DB::raw("DATE_FORMAT({$column}, '%Y-%m') as ym"),
                    DB::raw('COUNT(*) as count'),
                    DB::raw('COALESCE(SUM(amount), 0) as amount')
                )
                ->groupBy('ym')
                ->get();

            foreach ($rows as $row) {
                if ($buckets->has($row->ym)) {
                    $buckets[$row->ym]['count']  = (int) $row->count;
                    $buckets[$row->ym]['amount'] = (float) $row->amount;
                }
            }
        } catch (\Throwable $e) {
            // Table/column missing — return zeroed buckets
        }

        return $buckets->values()->map(function ($b) use ($valueKey) {
            $out = ['month' => $b['month'], 'label' => $b['label']];
            $out[$valueKey] = $valueKey === 'amount'
                ? round($b['amount'], 2)
                : $b['count'];
            return $out;
        })->all();
    }

    protected function wrap(array $data): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => 'Success',
            'data'    => $data,
        ]);
    }

    /**
     * Paginated responses use flat pagination fields (current_page, per_page,
     * total, last_page) PLUS meta — fetchApi preserves the wrapper for these.
     */
    protected function wrapPaginated(array $rows, int $page, int $perPage, int $total): JsonResponse
    {
        $lastPage = max(1, (int) ceil($total / $perPage));

        return response()->json([
            'success'      => true,
            'message'      => 'Success',
            'data'         => $rows,
            'current_page' => $page,
            'per_page'     => $perPage,
            'total'        => $total,
            'last_page'    => $lastPage,
            'meta'         => [
                'current_page' => $page,
                'per_page'     => $perPage,
                'total'        => $total,
                'last_page'    => $lastPage,
            ],
        ]);
    }

    // ──────────────────────────────────────────────
    //  Empty section shapes (graceful degradation)
    // ──────────────────────────────────────────────

    protected function emptySummary(): array
    {
        return [
            'promoter' => ['id' => '', 'code' => '', 'status' => 'inactive', 'commission_rate' => null],
            'total_clicks' => 0, 'total_registrations' => 0, 'converted_users' => 0,
            'total_revenue' => 0, 'total_commission' => 0, 'pending_commission' => 0,
            'registration_trend' => [],
        ];
    }

    protected function emptyReferrals(): array
    {
        return [
            'total_clicks' => 0, 'total_visitors' => 0, 'registered_users' => 0,
            'premium_users' => 0, 'conversion_rate' => 0, 'premium_conversion_rate' => 0,
            'click_trend' => [], 'registration_trend' => [],
        ];
    }

    protected function emptyRevenue(): array
    {
        return [
            'commission_rate' => 0, 'generated_revenue' => 0, 'earned_commission' => 0,
            'pending_payment' => 0, 'approved_balance' => 0, 'paid_amount' => 0,
            'monthly_earnings' => [], 'total_commissions_count' => 0,
        ];
    }

    protected function emptyPerformance(): array
    {
        return [
            'total_clicks' => 0, 'total_registrations' => 0, 'premium_users' => 0,
            'conversion_rate' => 0, 'premium_conversion_rate' => 0,
            'revenue_per_user' => 0, 'total_revenue' => 0, 'by_source' => [],
        ];
    }
}
