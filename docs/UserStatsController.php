<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\ExamAttempt;
use App\Models\Question;
use App\Models\Subscription;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * User Stats Controller
 *
 * Provides aggregated user statistics for the admin dashboard.
 * This is the endpoint that the frontend's `userApi.getStats()`
 * calls to populate live user metrics across KPI cards, the
 * summary section, and revenue analytics.
 *
 * Route: GET /api/v1/admin/users/stats
 *
 * Expected response shape (matched to frontend usage):
 *   {
 *     success: true,
 *     data: {
 *       total: number,          // total user count
 *       total_users: number,    // alias for total
 *       premium: number,        // premium user count
 *       premium_users: number,  // alias for premium
 *       students: number,       // student count
 *       total_students: number, // alias for students
 *       active: number,         // active user count
 *       inactive: number,       // inactive user count
 *       byRole: {               // breakdown by role
 *         student: number,
 *         admin: number,
 *         encoder: number,
 *         teacher: number,
 *         promoter?: number,
 *       },
 *       growth: [               // monthly growth (last 6 months)
 *         { month: string, users: number },
 *       ],
 *     },
 *   }
 */
class UserStatsController extends Controller
{
    /**
     * Cache TTL in seconds (5 minutes).
     */
    protected int $cacheTtl = 300;

    /**
     * GET /api/v1/admin/users/stats
     */
    public function index(): JsonResponse
    {
        $data = Cache::remember('admin_users_stats', $this->cacheTtl, function () {
            return $this->buildStats();
        });

        return response()->json([
            'success' => true,
            'message' => 'Success',
            'data'    => $data,
        ]);
    }

    /**
     * Build the user statistics payload.
     */
    protected function buildStats(): array
    {
        // ── Totals ─────────────────────────────────────────────────
        $total    = (int) User::count();
        $active   = (int) User::where('is_active', true)->count();
        $inactive = $total - $active;

        // ── Premium ────────────────────────────────────────────────
        $premium = (int) User::where('is_premium', true)->count();

        // ── By role ────────────────────────────────────────────────
        $byRole = User::select('role', DB::raw('COUNT(*) as count'))
            ->groupBy('role')
            ->pluck('count', 'role')
            ->toArray();

        // Ensure all expected roles are present even if count is 0
        $roleDefaults = ['student' => 0, 'admin' => 0, 'encoder' => 0, 'teacher' => 0, 'promoter' => 0];
        foreach ($byRole as $role => $count) {
            $roleDefaults[$role] = (int) $count;
        }

        $students   = $roleDefaults['student'];
        $admins     = $roleDefaults['admin'];
        $encoders   = $roleDefaults['encoder'];
        $teachers   = $roleDefaults['teacher'];
        $promoters  = $roleDefaults['promoter'];

        // ── Monthly growth (last 6 months) ────────────────────────
        $growth = collect(range(5, 0))->map(function ($monthsAgo) {
            $date  = now()->subMonths($monthsAgo);
            $count = User::whereYear('created_at', $date->year)
                ->whereMonth('created_at', $date->month)
                ->count();

            return [
                'month' => $date->format('Y-m'),
                'users' => (int) $count,
            ];
        })->toArray();

        // ── Build the response with all expected aliases ──────────
        return [
            'total'          => $total,
            'total_users'    => $total,
            'premium'        => $premium,
            'premium_users'  => $premium,
            'students'       => $students,
            'total_students' => $students,
            'active'         => $active,
            'inactive'       => $inactive,
            'byRole'         => [
                'student'  => $students,
                'admin'    => $admins,
                'encoder'  => $encoders,
                'teacher'  => $teachers,
                'promoter' => $promoters,
            ],
            'growth'         => $growth,
        ];
    }
}
