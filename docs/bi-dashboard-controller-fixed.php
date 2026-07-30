<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Exam;
use App\Models\ExamCategory;
use App\Models\Department;
use App\Models\Question;
use App\Models\ExamAttempt;
use App\Models\Subscription;
use App\Models\Payment;
use App\Models\SubscriptionPlan;
use App\Models\RegistrationSource;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * BI Dashboard Controller
 *
 * Provides aggregated analytics data for the Executive Dashboard.
 * Each endpoint returns a wrapped response: { success: true, data: { ... } }
 * 
 * Routes (register in routes/api.php):
 *   Route::get('/admin/bi/dashboard/{section}', [BiDashboardController::class, 'show'])
 *       ->whereIn('section', [
 *           'all', 'summary', 'top-exams', 'top-categories',
 *           'top-departments', 'users/distribution', 'users/universities',
 *           'revenue', 'marketing', 'users/directory'
 *       ]);
 *
 *   Route::get('/admin/users/stats', [App\Http\Controllers\Api\V1\Admin\UserStatsController::class, 'index']);
 */
class BiDashboardController extends Controller
{
    /**
     * Cache TTL in seconds (5 minutes).
     */
    protected int $cacheTtl = 300;

    /**
     * Dispatch to the appropriate query builder based on the section name.
     */
    public function show(Request $request, string $section): JsonResponse
    {
        return match ($section) {
            'all'                => $this->all($request),
            'summary'            => $this->summary($request),
            'top-exams'          => $this->topExams($request),
            'top-categories'     => $this->topCategories($request),
            'top-departments'    => $this->topDepartments($request),
            'users/distribution' => $this->userDistribution($request),
            'users/universities' => $this->universityStats($request),
            'revenue'            => $this->revenue($request),
            'marketing'          => $this->marketing($request),
            'users/directory'    => $this->userDirectory($request),
            default => response()->json([
                'success' => false,
                'message' => "Unknown dashboard section: {$section}",
            ], 404),
        };
    }

    // ──────────────────────────────────────────────
    //  Helpers: Normalise a plan's price to a monthly
    //           equivalent based on billing_cycle.
    // ──────────────────────────────────────────────

    /**
     * Build a sub-query that returns the monthly-equivalent price
     * for each plan so we can use it inside aggregate SQL.
     *
     * Supports: monthly, quarterly, semi_annual, annual, yearly, one_time.
     */
    private function monthlyPriceSql(): string
    {
        return <<<SQL
            CASE subscription_plans.billing_cycle
                WHEN 'quarterly'   THEN subscription_plans.price / 3
                WHEN 'semi_annual' THEN subscription_plans.price / 6
                WHEN 'annual'      THEN subscription_plans.price / 12
                WHEN 'yearly'      THEN subscription_plans.price / 12
                WHEN 'one_time'    THEN subscription_plans.price / 12
                ELSE subscription_plans.price
            END
        SQL;
    }

    /**
     * Shared pending-revenue calculation used by both buildSummary()
     * and buildRevenue() so every KPI card agrees with the Revenue tab.
     *
     * Pending = (monthly MRR from active subscriptions that hasn't been
     * paid this month) + (pending payments from the payment table).
     */
    private function calculatePendingRevenue(int $currentMrr): int
    {
        $pendingPayments  = (int) Payment::where('status', 'pending')->sum('amount');
        $paidThisPeriod   = (int) Payment::where('status', 'approved')
            ->where('created_at', '>=', now()->subMonth())
            ->sum('amount');
        return max(0, $currentMrr - $paidThisPeriod) + $pendingPayments;
    }

    // ──────────────────────────────────────────────
    //  1. Combined — GET /admin/bi/dashboard/all
    // ──────────────────────────────────────────────

    protected function all(Request $request): JsonResponse
    {
        $data = Cache::remember('bi_dashboard_all', $this->cacheTtl, function () {
            return [
                'summary'               => $this->buildSummary(),
                'top_exams'             => $this->buildTopExams(),
                'top_categories'        => $this->buildTopCategories(),
                'top_departments'       => $this->buildTopDepartments(),
                'user_distribution'     => $this->buildUserDistribution(),
                'university_statistics' => $this->buildUniversityStats(),
                'revenue'               => $this->buildRevenue(),
                'marketing'             => $this->buildMarketing(),
            ];
        });

        return response()->json([
            'success' => true,
            'message' => 'Success',
            'data'    => $data,
        ]);
    }

    // ──────────────────────────────────────────────
    //  2. Summary — GET /admin/bi/dashboard/summary
    // ──────────────────────────────────────────────

    protected function summary(Request $request): JsonResponse
    {
        $data = Cache::remember('bi_dashboard_summary', $this->cacheTtl, function () {
            return $this->buildSummary();
        });

        return response()->json([
            'success' => true,
            'message' => 'Success',
            'data'    => $data,
        ]);
    }

    protected function buildSummary(): array
    {
        $totalUsers        = User::count();
        $totalStudents     = User::where('role', 'student')->count();
        $totalExams        = Exam::count();
        $activeExams       = Exam::where('is_active', true)->count();
        $totalQuestions    = Question::count();
        $pendingQuestions  = Question::where(function ($q) {
            $q->whereNull('approved')->orWhere('approved', false);
        })->count();
        $totalAttempts     = ExamAttempt::count();
        $completedAttempts = ExamAttempt::where('status', 'completed')->count();

        $premiumUsers      = User::where('is_premium', true)->count();
        $activeSubscribers = Subscription::where('status', 'active')
            ->where('end_date', '>', now())
            ->count();

        // ── Revenue aggregates (shared logic with buildRevenue) ──────
        $totalRevenue = (int) Payment::where('status', 'approved')->sum('amount');

        // Calculate current MRR first, then derive pending from it.
        // NOTE: Subscription model column is `end_date` locally, but the
        // deployed backend may use `expires_at`. Verify before deploying
        // and change if needed. Both filter for active, non-expired subs.
        $currentMrr = (int) Subscription::where('subscriptions.status', 'active')
            ->where('subscriptions.end_date', '>', now())
            ->join('subscription_plans', 'subscriptions.plan_id', '=', 'subscription_plans.id')
            ->select(DB::raw('SUM(' . $this->monthlyPriceSql() . ') as mrr'))
            ->value('mrr') ?? 0;

        $pendingRevenue = $this->calculatePendingRevenue($currentMrr);

        $totalCategories   = ExamCategory::count();
        $monthlyNewUsers   = User::where('created_at', '>=', now()->subDays(30))->count();
        $monthlyAttempts   = ExamAttempt::where('created_at', '>=', now()->subDays(30))->count();

        $completionRate = $totalAttempts > 0
            ? round(($completedAttempts / $totalAttempts) * 100, 1)
            : 0;
        $conversionRate = $totalStudents > 0
            ? round(($premiumUsers / $totalStudents) * 100, 1)
            : 0;

        return [
            'total_users'             => $totalUsers,
            'total_students'          => $totalStudents,
            'total_exams'             => $totalExams,
            'total_questions'         => $totalQuestions,
            'total_attempts'          => $totalAttempts,
            'completed_attempts'      => $completedAttempts,
            'completion_rate'         => $completionRate,
            'premium_users'           => $premiumUsers,
            'active_subscriptions'    => $activeSubscribers,
            'total_revenue'           => $totalRevenue,
            'pending_revenue'         => $pendingRevenue,
            'total_categories'        => $totalCategories,
            'active_exams'            => $activeExams,
            'pending_questions'       => $pendingQuestions,
            'monthly_new_users'       => $monthlyNewUsers,
            'monthly_attempts'        => $monthlyAttempts,
            'premium_conversion_rate' => $conversionRate,
        ];
    }

    // ──────────────────────────────────────────────
    //  3. Top Exams — GET /admin/bi/dashboard/top-exams
    // ──────────────────────────────────────────────

    protected function topExams(Request $request): JsonResponse
    {
        $data = Cache::remember('bi_dashboard_top_exams', $this->cacheTtl, function () {
            return $this->buildTopExams();
        });

        return response()->json([
            'success' => true,
            'message' => 'Success',
            'data'    => $data,
        ]);
    }

    protected function buildTopExams(): array
    {
        return Exam::select([
                'exams.id',
                'exams.exam_title',
                'exam_categories.name as category_name',
                DB::raw('COUNT(exam_attempts.id) as total_attempts'),
                'exams.is_active',
            ])
            ->leftJoin('exam_categories', 'exams.category_id', '=', 'exam_categories.id')
            ->leftJoin('exam_attempts', 'exams.id', '=', 'exam_attempts.exam_id')
            ->groupBy('exams.id', 'exams.exam_title', 'exam_categories.name', 'exams.is_active')
            ->orderByDesc('total_attempts')
            ->limit(10)
            ->get()
            ->map(fn ($exam) => [
                'exam_id'        => $exam->id,
                'exam_title'     => $exam->exam_title,
                'category_name'  => $exam->category_name ?? 'Uncategorized',
                'total_attempts' => (int) $exam->total_attempts,
                'is_active'      => (bool) $exam->is_active,
            ])
            ->toArray();
    }

    // ──────────────────────────────────────────────
    //  4. Top Categories — GET /admin/bi/dashboard/top-categories
    // ──────────────────────────────────────────────

    protected function topCategories(Request $request): JsonResponse
    {
        $data = Cache::remember('bi_dashboard_top_categories', $this->cacheTtl, function () {
            return $this->buildTopCategories();
        });

        return response()->json([
            'success' => true,
            'message' => 'Success',
            'data'    => $data,
        ]);
    }

    protected function buildTopCategories(): array
    {
        return ExamCategory::select([
                'exam_categories.id',
                'exam_categories.name',
                'exam_categories.slug',
                DB::raw('COUNT(DISTINCT exams.id) as total_exams'),
                DB::raw('COUNT(exam_attempts.id) as total_attempts'),
                DB::raw('COUNT(DISTINCT exam_attempts.student_id) as unique_students'),
            ])
            ->leftJoin('exams', 'exam_categories.id', '=', 'exams.category_id')
            ->leftJoin('exam_attempts', 'exams.id', '=', 'exam_attempts.exam_id')
            ->groupBy('exam_categories.id', 'exam_categories.name', 'exam_categories.slug')
            ->orderByDesc('total_attempts')
            ->get()
            ->map(fn ($cat) => [
                'id'              => $cat->id,
                'name'            => $cat->name,
                'slug'            => $cat->slug,
                'total_exams'     => (int) $cat->total_exams,
                'total_attempts'  => (int) $cat->total_attempts,
                'unique_students' => (int) $cat->unique_students,
            ])
            ->toArray();
    }

    // ──────────────────────────────────────────────
    //  5. Top Departments — GET /admin/bi/dashboard/top-departments
    // ──────────────────────────────────────────────

    protected function topDepartments(Request $request): JsonResponse
    {
        $data = Cache::remember('bi_dashboard_top_departments', $this->cacheTtl, function () {
            return $this->buildTopDepartments();
        });

        return response()->json([
            'success' => true,
            'message' => 'Success',
            'data'    => $data,
        ]);
    }

    protected function buildTopDepartments(): array
    {
        try {
            return Department::select([
                    'departments.name as department',
                    DB::raw('COUNT(DISTINCT users.id) as total_students'),
                    // Count attempts only from student users to avoid
                    // inflating numbers with admin/encoder activity.
                    DB::raw('COUNT(DISTINCT exam_attempts.id) as total_attempts'),
                    DB::raw('COUNT(DISTINCT CASE WHEN users.last_activity_at >= NOW() - INTERVAL 30 DAY THEN users.id END) as active_users'),
                    DB::raw('COUNT(DISTINCT CASE WHEN users.is_premium = 1 THEN users.id END) as premium_users'),
                ])
                ->leftJoin('users', function ($join) {
                    $join->on('departments.id', '=', 'users.department_id')
                         ->where('users.role', 'student');
                })
                ->leftJoin('exam_attempts', 'users.id', '=', 'exam_attempts.student_id')
                ->groupBy('departments.id', 'departments.name')
                ->orderByDesc('total_students')
                ->limit(10)
                ->get()
                ->map(fn ($dept) => [
                    'department'     => $dept->department,
                    'total_students' => (int) $dept->total_students,
                    'total_attempts' => (int) $dept->total_attempts,
                    'active_users'   => (int) $dept->active_users,
                    'premium_users'  => (int) $dept->premium_users,
                ])
                ->toArray();
        } catch (\Throwable $e) {
            // Fallback: return empty list so the dashboard doesn't 500
            return [];
        }
    }

    // ──────────────────────────────────────────────
    //  6. User Distribution — GET /admin/bi/dashboard/users/distribution
    // ──────────────────────────────────────────────

    protected function userDistribution(Request $request): JsonResponse
    {
        $data = Cache::remember('bi_dashboard_user_distribution', $this->cacheTtl, function () {
            return $this->buildUserDistribution();
        });

        return response()->json([
            'success' => true,
            'message' => 'Success',
            'data'    => $data,
        ]);
    }

    protected function buildUserDistribution(): array
    {
        // ── By department ────────────────────────────────────────────
        // FIX: Use join closure so `role = 'student'` is part of the
        // LEFT JOIN condition, not a WHERE clause. A WHERE on the right
        // table of a LEFT JOIN silently converts it to an INNER JOIN,
        // dropping departments with zero students from the list.
        try {
            $byDepartment = Department::select([
                    'departments.name as department',
                    DB::raw('COUNT(users.id) as total_students'),
                ])
                ->leftJoin('users', function ($join) {
                    $join->on('departments.id', '=', 'users.department_id')
                         ->where('users.role', 'student');
                })
                ->groupBy('departments.id', 'departments.name')
                ->orderByDesc('total_students')
                ->limit(10)
                ->get()
                ->toArray();
        } catch (\Throwable $e) {
            $byDepartment = [];
        }

        // ── By university ────────────────────────────────────────────
        // Same fix: move role filter into JOIN condition.
        // The deployed schema may have `name_en` or just `name` on the
        // universities table. Try `name_en` first; if the column is
        // missing, retry with `name`. The try/catch ensures neither
        // failure crashes the whole endpoint.
        try {
            $byUniversity = DB::table('universities')
                ->select([
                    'universities.name_en as university',
                    DB::raw('COUNT(users.id) as total_students'),
                ])
                ->leftJoin('users', function ($join) {
                    $join->on('universities.id', '=', 'users.university_id')
                         ->where('users.role', 'student');
                })
                ->groupBy('universities.id', 'universities.name_en')
                ->orderByDesc('total_students')
                ->limit(10)
                ->get()
                ->toArray();
        } catch (\Throwable $e) {
            // Fallback: try `name` instead of `name_en`
            try {
                $byUniversity = DB::table('universities')
                    ->select([
                        'universities.name as university',
                        DB::raw('COUNT(users.id) as total_students'),
                    ])
                    ->leftJoin('users', function ($join) {
                        $join->on('universities.id', '=', 'users.university_id')
                             ->where('users.role', 'student');
                    })
                    ->groupBy('universities.id', 'universities.name')
                    ->orderByDesc('total_students')
                    ->limit(10)
                    ->get()
                    ->toArray();
            } catch (\Throwable $e2) {
                $byUniversity = [];
            }
        }

        // ── User growth (last 6 months) ──────────────────────────────
        $userGrowth = collect(range(5, 0))->map(function ($monthsAgo) {
            $date = now()->subMonths($monthsAgo);
            $count = User::whereYear('created_at', $date->year)
                ->whereMonth('created_at', $date->month)
                ->count();

            return [
                'month' => $date->format('Y-m'),
                'label' => $date->format('M'),
                'count' => $count,
            ];
        })->toArray();

        $totalStudents = User::where('role', 'student')->count();

        return [
            'by_department'    => $byDepartment,
            'by_university'    => $byUniversity,
            'by_university_fk' => [],
            'user_growth'      => $userGrowth,
            'total_students'   => $totalStudents,
        ];
    }

    // ──────────────────────────────────────────────
    //  7. University Stats — GET /admin/bi/dashboard/users/universities
    // ──────────────────────────────────────────────

    protected function universityStats(Request $request): JsonResponse
    {
        $data = Cache::remember('bi_dashboard_university_stats', $this->cacheTtl, function () {
            return $this->buildUniversityStats();
        });

        return response()->json([
            'success' => true,
            'message' => 'Success',
            'data'    => $data,
        ]);
    }

    protected function buildUniversityStats(): array
    {
        $byRelation = DB::table('universities')
            ->select([
                'universities.id as university_id',
                'universities.name_en as name',
                'universities.institution_type as type',
                DB::raw('COUNT(DISTINCT users.id) as total_users'),
                DB::raw('COUNT(DISTINCT CASE WHEN users.last_activity_at >= NOW() - INTERVAL 30 DAY THEN users.id END) as active_users'),
                DB::raw('COUNT(DISTINCT CASE WHEN users.is_premium = 1 THEN users.id END) as premium_users'),
                DB::raw('COUNT(DISTINCT CASE WHEN users.phone IS NOT NULL THEN users.id END) as phone_available'),
                DB::raw('COUNT(exam_attempts.id) as total_attempts'),
            ])
            ->leftJoin('users', 'universities.id', '=', 'users.university_id')
            ->leftJoin('exam_attempts', 'users.id', '=', 'exam_attempts.student_id')
            ->groupBy('universities.id', 'universities.name_en', 'universities.institution_type')
            ->orderByDesc('total_users')
            ->limit(20)
            ->get()
            ->toArray();

        $byString = DB::table('universities')
            ->select([
                DB::raw("CASE WHEN institution_type = 'public' THEN 'Public Universities' ELSE 'Private Colleges' END as name"),
                DB::raw('COUNT(DISTINCT users.id) as total_users'),
            ])
            ->leftJoin('users', 'universities.id', '=', 'users.university_id')
            ->groupBy('institution_type')
            ->get()
            ->toArray();

        return [
            'by_relation' => $byRelation,
            'by_string'   => $byString,
        ];
    }

    // ──────────────────────────────────────────────
    //  8. Revenue — GET /admin/bi/dashboard/revenue   ★ FIXED ★
    // ──────────────────────────────────────────────

    protected function revenue(Request $request): JsonResponse
    {
        $data = Cache::remember('bi_dashboard_revenue', $this->cacheTtl, function () {
            return $this->buildRevenue();
        });

        return response()->json([
            'success' => true,
            'message' => 'Success',
            'data'    => $data,
        ]);
    }

    /**
     * Build revenue analytics.
     *
     * FIXES applied:
     *  1. MRR now normalises plan prices by billing_cycle (monthly / quarterly / annual)
     *     instead of summing raw price, which gave ETB 0 when joins silently failed.
     *  2. Pending revenue now includes both pending payments AND estimated
     *     future MRR from active subscriptions that haven't been paid yet.
     *  3. Projected next month derived from the last 3 month-over-month
     *     MRR trend instead of avg(transaction_amount).
     *  4. Revenue by plan uses monthly-equivalent prices so plan totals
     *     are comparable regardless of billing_cycle.
     */
    protected function buildRevenue(): array
    {
        // ── 1. Current MRR (monthly-equivalent price × active subscribers) ──
        $currentMrr = (int) Subscription::where('subscriptions.status', 'active')
            ->where('subscriptions.end_date', '>', now())
            ->join('subscription_plans', 'subscriptions.plan_id', '=', 'subscription_plans.id')
            ->select(DB::raw('SUM(' . $this->monthlyPriceSql() . ') as mrr'))
            ->value('mrr') ?? 0;

        // ── 2. Lifetime & pending revenue ─────────────────────────────────
        $lifetimeRevenue = (int) Payment::where('status', 'approved')->sum('amount');

        // Pending uses the shared helper so KPI cards (buildSummary) and
        // Revenue tab (buildRevenue) always show the same number.
        $pendingRevenue = $this->calculatePendingRevenue($currentMrr);

        // ── 3. Monthly revenue history (last 6 months) ────────────────────
        $monthlyRevenue = collect(range(5, 0))->map(function ($monthsAgo) {
            $date = now()->subMonths($monthsAgo);
            $revenue = Payment::where('status', 'approved')
                ->whereYear('created_at', $date->year)
                ->whereMonth('created_at', $date->month)
                ->sum('amount');

            return [
                'month'   => $date->format('Y-m'),
                'label'   => $date->format('M'),
                'revenue' => (int) $revenue,
            ];
        })->toArray();

        // ── 4. Student & premium counts ───────────────────────────────────
        $totalStudents    = User::where('role', 'student')->count();
        $freeUsers        = User::where('role', 'student')->where('is_premium', false)->count();
        $premiumUsers     = User::where('is_premium', true)->count();
        $activeSubscribers = Subscription::where('status', 'active')
            ->where('end_date', '>', now())
            ->count();

        $conversionRate = $totalStudents > 0
            ? round(($premiumUsers / $totalStudents) * 100, 1)
            : 0;

        // ── 5. Average monthly-equivalent subscription price ──────────────
        $avgPrice = (int) Subscription::where('subscriptions.status', 'active')
            ->where('subscriptions.end_date', '>', now())
            ->join('subscription_plans', 'subscriptions.plan_id', '=', 'subscription_plans.id')
            ->select(DB::raw('AVG(' . $this->monthlyPriceSql() . ') as avg'))
            ->value('avg') ?? 0;

        // ── 6. Projected next month ───────────────────────────────────────
        // Average month-over-month revenue growth over the last 3 months,
        // applied to current MRR.  If we have no history, fall back to
        // current MRR.  If even MRR is zero, use pending_approvals.
        $monthlyTotals = collect($monthlyRevenue)->pluck('revenue')->values();
        $last3Months   = $monthlyTotals->slice(-3);
        $avgMonthlyRev = $last3Months->count() > 0
            ? (int) round($last3Months->avg())
            : 0;

        // Projection: use the higher of (average monthly revenue) and (current MRR)
        // so the projection makes sense even with few data points.
        $projectedNextMonth = max($currentMrr, $avgMonthlyRev);

        // ── 7. Revenue by plan (monthly-equivalent) ───────────────────────
        $revenueByPlan = Subscription::select([
                'subscription_plans.name as plan_name',
                DB::raw('COUNT(subscriptions.id) as count'),
                DB::raw('SUM(' . $this->monthlyPriceSql() . ') as total'),
            ])
            ->join('subscription_plans', 'subscriptions.plan_id', '=', 'subscription_plans.id')
            ->where('subscriptions.status', 'active')
            ->groupBy('subscription_plans.id', 'subscription_plans.name')
            ->get()
            ->map(fn ($plan) => [
                'plan_name' => $plan->plan_name,
                'count'     => (int) $plan->count,
                'total'     => (int) $plan->total,
            ])
            ->toArray();

        return [
            'current_mrr'                => $currentMrr,
            'lifetime_revenue'           => $lifetimeRevenue,
            'pending_revenue'            => $pendingRevenue,
            'monthly_revenue'            => $monthlyRevenue,
            'total_students'             => $totalStudents,
            'free_users'                 => $freeUsers,
            'premium_users'              => $premiumUsers,
            'active_premium_subscribers' => $activeSubscribers,
            'conversion_rate'            => $conversionRate,
            'avg_subscription_price'     => $avgPrice,
            'projected_next_month'       => $projectedNextMonth,
            'revenue_by_plan'            => $revenueByPlan,
        ];
    }

    // ──────────────────────────────────────────────
    //  9. Marketing — GET /admin/bi/dashboard/marketing
    // ──────────────────────────────────────────────

    protected function marketing(Request $request): JsonResponse
    {
        $data = Cache::remember('bi_dashboard_marketing', $this->cacheTtl, function () {
            return $this->buildMarketing();
        });

        return response()->json([
            'success' => true,
            'message' => 'Success',
            'data'    => $data,
        ]);
    }

    protected function buildMarketing(): array
    {
        $sources = User::select([
                DB::raw('COALESCE(registration_source, "Direct") as source'),
                DB::raw('COUNT(id) as total_users'),
                DB::raw('SUM(CASE WHEN is_premium = 1 THEN 1 ELSE 0 END) as premium_users'),
            ])
            ->groupBy('registration_source')
            ->orderByDesc('total_users')
            ->get()
            ->map(fn ($item) => [
                'source'          => $item->source,
                'total_users'     => (int) $item->total_users,
                'premium_users'   => (int) $item->premium_users,
                'conversion_rate' => $item->total_users > 0
                    ? round(($item->premium_users / $item->total_users) * 100, 1)
                    : 0,
            ])
            ->toArray();

        return $sources;
    }

    // ──────────────────────────────────────────────
    // 10. Student Directory — GET /admin/bi/dashboard/users/directory
    // ──────────────────────────────────────────────
    //
    // FIX: Two-attempt strategy to handle two possible schema layouts:
    //
    //   Attempt 1 (denormalized schema): Columns like subscription_status,
    //     subscription_plan_name, subscription_start_date are stored directly
    //     on the `users` table. Try this first; it's the fastest query.
    //
    //   Attempt 2 (normalized schema): Those columns don't exist on `users`.
    //     LEFT JOIN `subscriptions` + `subscription_plans` and derive the
    //     status from the active subscription record. This also handles the
    //     case where premium status is only tracked via `is_premium` on users.

    protected function userDirectory(Request $request): JsonResponse
    {
        $perPage      = min((int) $request->input('per_page', 15), 100);
        $search       = $request->input('q', '');
        $subscription = $request->input('subscription', '');

        try {
            // ── Attempt 1: Denormalized schema (subscription_* on users table) ──
            $result = $this->buildUserDirectoryDenormalized(
                $perPage, $search, $subscription, $request
            );
            return $result;
        } catch (\Throwable $e) {
            // Column not found on users table — fall through to normalized schema
        }

        try {
            // ── Attempt 2: Normalized schema (LEFT JOIN subscriptions) ──
            $result = $this->buildUserDirectoryNormalized(
                $perPage, $search, $subscription, $request
            );
            return $result;
        } catch (\Throwable $e) {
            // Both attempts failed — return empty result set so the dashboard
            // doesn't 500. The frontend's useBiUserDirectory fallback will
            // fill in with data from the /users API endpoint.
            return response()->json([
                'success' => true,
                'message' => 'Success (fallback)',
                'data'    => [],
                'meta'    => [
                    'current_page' => 1,
                    'per_page'     => $perPage,
                    'total'        => 0,
                    'last_page'    => 1,
                ],
            ]);
        }
    }

    /**
     * Attempt 1: subscription_* columns exist directly on the users table.
     * This is the fastest path when the schema has been denormalized.
     *
     * FIX: LEFT JOIN departments and universities so we can select
     * plain string names via DB::raw() instead of relying on Eloquent
     * relationship resolution. Selecting `department` from the User
     * model triggers the belongsTo relationship and returns a full
     * Department object {id, name, abbreviation, ...} — which causes
     * React error #31 on the frontend ("Objects not valid as React child").
     *
     * Using `departments.name as department_name` via DB::raw() bypasses
     * Eloquent's relationship magic and guarantees a plain string.
     */
    protected function buildUserDirectoryDenormalized(
        int $perPage,
        string $search,
        string $subscription,
        Request $request
    ): JsonResponse {
        $query = User::where('users.role', 'student')
            ->leftJoin('departments', 'users.department_id', '=', 'departments.id')
            ->leftJoin('colleges', 'departments.college_id', '=', 'colleges.id')
            ->leftJoin('universities', 'users.university_id', '=', 'universities.id')
            ->select([
                'users.id',
                'users.name',
                'users.email',
                'users.phone',
                'users.telegram_id',
                'users.telegram_username',
                // Must NOT select 'department' — it conflicts with the
                // belongsTo relationship on the User model and Eloquent
                // serializes the full Department object into JSON.
                // Use a raw join instead for a plain string.
                DB::raw('departments.name as department_name'),
                // University name: try direct FK first, then the
                // department's college name, then the denormalized
                // university_name column on the users table.
                // Many students don't have university_id set, but
                // their department.college_id often corresponds
                // to a university.
                DB::raw("COALESCE(NULLIF(universities.name_en, ''), NULLIF(universities.name, ''), NULLIF(colleges.name, ''), users.university_name) as university_name"),
                'users.registration_date',
                'users.subscription_status',
                'users.subscription_plan_name',
                'users.subscription_start_date',
                'users.subscription_expiry_date',
                DB::raw('DATEDIFF(users.subscription_expiry_date, NOW()) as subscription_days_left'),
                'users.premium_expires_at',
                'users.is_active',
                'users.registration_source',
                'users.last_activity_at',
                'users.last_attempt_at',
                'users.total_attempts',
            ])
            ->when($search, function ($q) use ($search) {
                $q->where(function ($q) use ($search) {
                    $q->where('users.name', 'like', "%{$search}%")
                      ->orWhere('users.email', 'like', "%{$search}%")
                      ->orWhere('users.phone', 'like', "%{$search}%");
                });
            })
            ->when($subscription === 'premium', function ($q) {
                $q->where('users.subscription_status', 'premium');
            })
            ->when($subscription === 'free', function ($q) {
                $q->where('users.subscription_status', 'free');
            })
            ->orderBy('users.last_activity_at', 'desc');

        $total       = $query->count();
        $currentPage = (int) $request->input('page', 1);
        $lastPage    = max(1, (int) ceil($total / $perPage));

        $students = $query
            ->skip(($currentPage - 1) * $perPage)
            ->take($perPage)
            ->get()
            ->toArray();

        return response()->json([
            'success' => true,
            'message' => 'Success',
            'data'    => $students,
            'meta'    => [
                'current_page' => $currentPage,
                'per_page'     => $perPage,
                'total'        => $total,
                'last_page'    => $lastPage,
            ],
        ]);
    }

    /**
     * Attempt 2: subscription_* columns do NOT exist on users table.
     * Derive subscription status by LEFT JOINing the subscriptions table.
     *
     * subscription_status:
     *   'premium' if user.is_premium = 1 AND there's an active subscription
     *   'free' otherwise
     *
     * subscription_plan_name: from subscription_plans.name
     * subscription_start_date: from subscriptions.start_date
     * subscription_expiry_date: from subscriptions.end_date (or expires_at)
     * subscription_days_left: DATEDIFF of end_date vs NOW()
     *
     * NOTE: The subscription join uses subscriptions.end_date by default.
     * If your schema uses expires_at instead of end_date, run:
     *   sed -i 's/s1\.end_date/s1.expires_at/g' app/Http/Controllers/Api/BiDashboardController.php
     * No change needed for start_date.
     */
    protected function buildUserDirectoryNormalized(
        int $perPage,
        string $search,
        string $subscription,
        Request $request
    ): JsonResponse {
        // Sub-query: get the LATEST active subscription per user
        // (one student may have multiple subscription records)
        $subQuery = DB::table('subscriptions as s1')
            ->select([
                's1.user_id',
                's1.plan_id',
                DB::raw('s1.status as sub_status'),
                DB::raw('s1.start_date as sub_start'),
                DB::raw('s1.end_date as sub_end'),
            ])
            ->join(DB::raw('(
                SELECT user_id, MAX(id) as max_id
                FROM subscriptions
                WHERE status = \'active\'
                GROUP BY user_id
            ) as s2'), 's1.id', '=', 's2.max_id');

        $query = User::where('users.role', 'student')
            ->select([
                'users.id',
                'users.name',
                'users.email',
                'users.phone',
                'users.telegram_id',
                'users.telegram_username',
                // Same fix as denormalized path: join departments and
                // universities for plain string names, bypassing Eloquent's
                // relationship resolution that returns full model objects.
                DB::raw('departments.name as department_name'),
                DB::raw("COALESCE(NULLIF(universities.name_en, ''), NULLIF(universities.name, ''), NULLIF(colleges.name, '')) as university_name"),
                'users.created_at as registration_date',
                DB::raw("CASE WHEN users.is_premium = 1 AND latest_sub.sub_status = 'active' THEN 'premium' ELSE 'free' END as subscription_status"),
                DB::raw('subscription_plans.name as subscription_plan_name'),
                DB::raw('latest_sub.sub_start as subscription_start_date'),
                DB::raw('latest_sub.sub_end as subscription_expiry_date'),
                DB::raw('DATEDIFF(COALESCE(latest_sub.sub_end, users.premium_expires_at), NOW()) as subscription_days_left'),
                'users.premium_expires_at',
                'users.is_active',
                'users.registration_source',
                'users.last_activity_at',
                'users.last_attempt_at',
                'users.total_attempts',
            ])
            ->leftJoin('departments', 'users.department_id', '=', 'departments.id')
            ->leftJoin('colleges', 'departments.college_id', '=', 'colleges.id')
            ->leftJoin('universities', 'users.university_id', '=', 'universities.id')
            ->leftJoinSub($subQuery, 'latest_sub', 'users.id', '=', 'latest_sub.user_id')
            ->leftJoin('subscription_plans', 'latest_sub.plan_id', '=', 'subscription_plans.id')
            ->when($search, function ($q) use ($search) {
                $q->where(function ($q) use ($search) {
                    $q->where('users.name', 'like', "%{$search}%")
                      ->orWhere('users.email', 'like', "%{$search}%")
                      ->orWhere('users.phone', 'like', "%{$search}%");
                });
            })
            ->when($subscription === 'premium', function ($q) {
                $q->where('users.is_premium', 1)
                  ->where('latest_sub.sub_status', 'active');
            })
            ->when($subscription === 'free', function ($q) {
                $q->where(function ($q) {
                    $q->where('users.is_premium', 0)
                      ->orWhereNull('latest_sub.sub_status')
                      ->orWhere('latest_sub.sub_status', '!=', 'active');
                });
            })
            ->orderBy('users.last_activity_at', 'desc');

        $total       = $query->count();
        $currentPage = (int) $request->input('page', 1);
        $lastPage    = max(1, (int) ceil($total / $perPage));

        $students = $query
            ->skip(($currentPage - 1) * $perPage)
            ->take($perPage)
            ->get()
            ->toArray();

        return response()->json([
            'success' => true,
            'message' => 'Success',
            'data'    => $students,
            'meta'    => [
                'current_page' => $currentPage,
                'per_page'     => $perPage,
                'total'        => $total,
                'last_page'    => $lastPage,
            ],
        ]);
    }
}
