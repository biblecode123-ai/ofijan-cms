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
            'all'               => $this->all($request),
            'summary'           => $this->summary($request),
            'top-exams'         => $this->topExams($request),
            'top-categories'    => $this->topCategories($request),
            'top-departments'   => $this->topDepartments($request),
            'users/distribution' => $this->userDistribution($request),
            'users/universities' => $this->universityStats($request),
            'revenue'           => $this->revenue($request),
            'marketing'         => $this->marketing($request),
            'users/directory'   => $this->userDirectory($request),
            default => response()->json([
                'success' => false,
                'message' => "Unknown dashboard section: {$section}",
            ], 404),
        };
    }

    // ──────────────────────────────────────────────
    //  1. Combined — GET /admin/bi/dashboard/all
    // ──────────────────────────────────────────────

    /**
     * Wraps all 8 sections into a single response.
     * Cache key: 'bi_dashboard_all'
     */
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

    /**
     * Core KPI numbers shown in the 6 stat cards.
     * Cache key: 'bi_dashboard_summary'
     */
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
        $totalUsers       = User::count();
        $totalStudents    = User::where('role', 'student')->count();
        $totalExams       = Exam::count();
        $activeExams      = Exam::where('is_active', true)->count();
        $totalQuestions   = Question::count();
        $pendingQuestions = Question::where(function ($q) {
            $q->whereNull('approved')->orWhere('approved', false);
        })->count();
        $totalAttempts    = ExamAttempt::count();
        $completedAttempts = ExamAttempt::where('status', 'completed')->count();

        $premiumUsers      = User::where('is_premium', true)->count();
        $activeSubscribers = Subscription::where('status', 'active')
            ->where('expires_at', '>', now())
            ->count();

        // Revenue aggregates
        $totalRevenue   = Payment::where('status', 'approved')->sum('amount');
        $pendingRevenue = Payment::where('status', 'pending')->sum('amount');

        $totalCategories   = ExamCategory::count();
        $monthlyNewUsers   = User::where('created_at', '>=', now()->subDays(30))->count();
        $monthlyAttempts   = ExamAttempt::where('created_at', '>=', now()->subDays(30))->count();

        $completionRate   = $totalAttempts > 0
            ? round(($completedAttempts / $totalAttempts) * 100, 1)
            : 0;
        $conversionRate   = $totalStudents > 0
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
            'total_revenue'           => (int) $totalRevenue,
            'pending_revenue'         => (int) $pendingRevenue,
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
        return Department::select([
                'departments.name as department',
                DB::raw('COUNT(DISTINCT students.id) as total_students'),
                DB::raw('COUNT(exam_attempts.id) as total_attempts'),
                DB::raw('COUNT(DISTINCT CASE WHEN users.last_activity_at >= NOW() - INTERVAL 30 DAY THEN users.id END) as active_users'),
                DB::raw('COUNT(DISTINCT CASE WHEN users.is_premium = 1 THEN users.id END) as premium_users'),
            ])
            ->leftJoin('users as students', 'departments.id', '=', 'students.department_id')
            ->leftJoin('users', 'departments.id', '=', 'users.department_id')
            ->leftJoin('exam_attempts', 'students.id', '=', 'exam_attempts.student_id')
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
        // Students by department
        $byDepartment = Department::select([
                'departments.name as department',
                DB::raw('COUNT(users.id) as total_students'),
            ])
            ->leftJoin('users', 'departments.id', '=', 'users.department_id')
            ->where('users.role', 'student')
            ->groupBy('departments.id', 'departments.name')
            ->orderByDesc('total_students')
            ->limit(10)
            ->get()
            ->toArray();

        // Students by university
        $byUniversity = DB::table('universities')
            ->select([
                'universities.name_en as university',
                DB::raw('COUNT(users.id) as total_students'),
            ])
            ->leftJoin('users', 'universities.id', '=', 'users.university_id')
            ->where('users.role', 'student')
            ->groupBy('universities.id', 'universities.name_en')
            ->orderByDesc('total_students')
            ->limit(10)
            ->get()
            ->toArray();

        // User growth — last 6 months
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
            'by_university_fk' => [], // Populate if your schema has university FK relationships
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
    //  8. Revenue — GET /admin/bi/dashboard/revenue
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

    protected function buildRevenue(): array
    {
        $currentMrr       = (int) Subscription::where('status', 'active')
            ->where('expires_at', '>', now())
            ->join('subscription_plans', 'subscriptions.plan_id', '=', 'subscription_plans.id')
            ->sum('subscription_plans.price');

        $lifetimeRevenue  = (int) Payment::where('status', 'approved')->sum('amount');
        $pendingRevenue   = (int) Payment::where('status', 'pending')->sum('amount');

        // Monthly revenue — last 6 months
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

        $totalStudents    = User::where('role', 'student')->count();
        $freeUsers        = User::where('role', 'student')->where('is_premium', false)->count();
        $premiumUsers     = User::where('is_premium', true)->count();
        $activeSubscribers = Subscription::where('status', 'active')
            ->where('expires_at', '>', now())
            ->count();

        $conversionRate   = $totalStudents > 0
            ? round(($premiumUsers / $totalStudents) * 100, 1)
            : 0;

        $avgPrice = Subscription::where('status', 'active')
            ->join('subscription_plans', 'subscriptions.plan_id', '=', 'subscription_plans.id')
            ->avg('subscription_plans.price');

        // Projected next month = average of last 3 months
        $last3MonthsAvg = Payment::where('status', 'approved')
            ->where('created_at', '>=', now()->subMonths(3))
            ->avg('amount');

        // Revenue by plan
        $revenueByPlan = Subscription::select([
                'subscription_plans.name as plan_name',
                DB::raw('COUNT(subscriptions.id) as count'),
                DB::raw('SUM(subscription_plans.price) as total'),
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
            'avg_subscription_price'     => (int) round($avgPrice ?: 0),
            'projected_next_month'       => (int) round($last3MonthsAvg ?: 0),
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
        // Group users by registration_source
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

        // If no registration sources exist, return empty array
        return $sources;
    }

    // ──────────────────────────────────────────────
    // 10. Student Directory — GET /admin/bi/dashboard/users/directory
    //     Query params: ?page=1&per_page=15&subscription=premium&q=search
    // ──────────────────────────────────────────────

    protected function userDirectory(Request $request): JsonResponse
    {
        $perPage     = min((int) $request->input('per_page', 15), 100);
        $search      = $request->input('q', '');
        $subscription = $request->input('subscription', '');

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

        // Total count before pagination
        $total = $query->count();
        $currentPage = (int) $request->input('page', 1);
        $lastPage = max(1, (int) ceil($total / $perPage));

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
