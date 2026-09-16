<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\StudyPlan;
use App\Models\StudyPlanTask;
use App\Models\StudySession;
use App\Models\StudyQuiz;
use App\Models\User;
use App\Models\Department;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Study Plans Controller
 *
 * Provides CRUD and analytics for student study plans.
 * The frontend's `studyPlanApi` tries these endpoints in order:
 *   1. /study-plans (or /study-plans/{id})
 *   2. /admin/study/plans (or /admin/study/plans/{id})
 *   3. /admin/study-plans (or /admin/study-plans/{id})
 *
 * Register ALL THREE in routes/api.php so whichever the proxy forwards works.
 *
 * Response format (standard Laravel API resource):
 *   List:   { success: true, data: [...], meta: { current_page, last_page, per_page, total } }
 *   Single: { success: true, data: { ... } }
 *   Stats:  { success: true, data: { active_plans, completed_plans, ... } }
 */
class StudyPlansController extends Controller
{
    /**
     * Cache TTL in seconds (5 minutes).
     */
    protected int $cacheTtl = 300;

    // ──────────────────────────────────────────────
    //  INDEX — GET /admin/study-plans
    //  Also handles: GET /admin/study/plans, GET /study-plans
    //  Query params: page, per_page, search, department_id, purpose,
    //                status, progress_min, progress_max, date_from, date_to,
    //                last_activity_from, last_activity_to
    // ──────────────────────────────────────────────

    public function index(Request $request): JsonResponse
    {
        $perPage  = min((int) $request->input('per_page', 15), 100);
        $search   = $request->input('search', '');
        $status   = $request->input('status', '');
        $purpose  = $request->input('purpose', '');
        $deptId   = $request->input('department_id', '');
        $progressMin = $request->input('progress_min', '');
        $progressMax = $request->input('progress_max', '');
        $dateFrom    = $request->input('date_from', '');
        $dateTo      = $request->input('date_to', '');
        $lastFrom    = $request->input('last_activity_from', '');
        $lastTo      = $request->input('last_activity_to', '');
        $institution = $request->input('institution', '');

        $query = StudyPlan::query()
            ->select([
                'study_plans.*',
                'users.name as student_name',
                'users.email as student_email',
                'departments.id as department_id',
                'departments.name as department_name',
            ])
            ->leftJoin('users', 'study_plans.student_id', '=', 'users.id')
            ->leftJoin('departments', 'users.department_id', '=', 'departments.id')
            ->with(['student:id,name,email,university']);

        // ── Filters ──

        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->where('users.name', 'like', "%{$search}%")
                  ->orWhere('study_plans.id', 'like', "%{$search}%")
                  ->orWhere('study_plans.purpose', 'like', "%{$search}%");
            });
        }

        if ($status) {
            $query->where('study_plans.status', $status);
        }

        if ($purpose) {
            $query->where('study_plans.purpose', 'like', "%{$purpose}%");
        }

        if ($deptId) {
            $query->where('users.department_id', $deptId);
        }

        if ($institution) {
            $query->where('users.university', 'like', "%{$institution}%");
        }

        if ($progressMin !== '') {
            $query->where('study_plans.current_progress', '>=', (int) $progressMin);
        }

        if ($progressMax !== '') {
            $query->where('study_plans.current_progress', '<=', (int) $progressMax);
        }

        if ($dateFrom) {
            $query->whereDate('study_plans.created_at', '>=', $dateFrom);
        }

        if ($dateTo) {
            $query->whereDate('study_plans.created_at', '<=', $dateTo);
        }

        if ($lastFrom) {
            $query->whereDate('study_plans.updated_at', '>=', $lastFrom);
        }

        if ($lastTo) {
            $query->whereDate('study_plans.updated_at', '<=', $lastTo);
        }

        // ── Pagination ──

        $currentPage = (int) $request->input('page', 1);
        $total = $query->count();
        $lastPage = max(1, (int) ceil($total / $perPage));

        $plans = $query
            ->orderBy('study_plans.updated_at', 'desc')
            ->skip(($currentPage - 1) * $perPage)
            ->take($perPage)
            ->get()
            ->map(fn ($plan) => $this->formatStudyPlan($plan));

        return response()->json([
            'success' => true,
            'message' => 'Success',
            'data'    => $plans,
            'meta'    => [
                'current_page' => $currentPage,
                'per_page'     => $perPage,
                'total'        => $total,
                'last_page'    => $lastPage,
            ],
        ]);
    }

    // ──────────────────────────────────────────────
    //  SHOW — GET /admin/study-plans/{id}
    //  Returns full StudyPlanDetail with timeline
    // ──────────────────────────────────────────────

    public function show(int $id): JsonResponse
    {
        $plan = StudyPlan::with([
            'student:id,name,email,gender,university',
            'tasks' => fn ($q) => $q->orderBy('order')->orderBy('scheduled_date'),
            'sessions' => fn ($q) => $q->orderBy('start_time', 'desc')->limit(20),
            'quizzes'  => fn ($q) => $q->orderBy('created_at', 'desc')->limit(10),
        ])->findOrFail($id);

        $totalTasks   = $plan->tasks->count();
        $doneTasks    = $plan->tasks->where('status', 'completed')->count();

        // ── Build learning timeline from tasks grouped by course/chapter ──
        $timeline = $this->buildTimeline($plan);

        // ── Study stats ──
        $questionsAnswered = (int) $plan->tasks->sum('questions_answered');
        $correctAnswers    = (int) $plan->tasks->sum('correct_answers');
        $totalStudyMinutes = (int) $plan->sessions->sum('duration_minutes');

        $avgScore = $questionsAnswered > 0
            ? round(($correctAnswers / $questionsAnswered) * 100, 1)
            : 0;

        return response()->json([
            'success' => true,
            'message' => 'Success',
            'data'    => [
                'id'                         => $plan->id,
                'student_id'                 => $plan->student_id,
                'student'                    => $plan->student ? [
                    'id'         => $plan->student->id,
                    'name'       => $plan->student->name,
                    'email'      => $plan->student->email,
                    'gender'     => $plan->student->gender,
                    'university' => $plan->student->university,
                ] : null,
                'student_name'               => $plan->student?->name,
                'department'                 => $plan->department ? [
                    'id'   => $plan->department->id,
                    'name' => $plan->department->name,
                ] : null,
                'department_id'              => $plan->department_id,
                'institution'                => $plan->institution,
                'purpose'                    => $plan->purpose,
                'purpose_label'              => $plan->purpose_label,
                'exam_type'                  => $plan->exam_type,
                'target_duration_days'       => $plan->target_duration_days,
                'duration_days'              => $plan->duration_days,
                'start_date'                 => $plan->start_date?->toIso8601String(),
                'created_at'                 => $plan->created_at->toIso8601String(),
                'expected_completion_date'   => $plan->expected_completion_date?->toIso8601String(),
                'exam_date'                  => $plan->exam_date?->toIso8601String(),
                'current_progress'           => $plan->current_progress,
                'progress'                   => $plan->progress ?? $plan->current_progress,
                'completed_topics'           => $doneTasks,
                'completed_tasks'            => $doneTasks,
                'remaining_topics'           => max(0, $totalTasks - $doneTasks),
                'remaining_tasks'            => max(0, $totalTasks - $doneTasks),
                'status'                     => $plan->status,
                'status_label'               => $plan->status_label ?? ucfirst($plan->status),
                'last_activity'              => $plan->updated_at?->toIso8601String(),
                'updated_at'                 => $plan->updated_at?->toIso8601String(),
                'stream'                     => $plan->stream,
                // StudyPlanDetail-specific fields
                'selected_courses'           => $plan->selected_courses ?? [],
                'target_study_days'          => $plan->target_study_days ?? $plan->target_duration_days,
                'daily_study_goal'           => $plan->daily_study_goal ?? 0,
                'overall_progress'           => $plan->progress ?? $plan->current_progress ?? 0,
                'questions_answered'         => $questionsAnswered,
                'correct_answers'            => $correctAnswers,
                'average_score'              => $avgScore,
                'total_study_time'           => $totalStudyMinutes,
                'current_streak'             => $plan->current_streak ?? 0,
                'estimated_completion_date'  => $plan->expected_completion_date?->toIso8601String(),
                'last_topic_studied'         => $plan->tasks->where('status', 'completed')->sortByDesc('updated_at')->first()?->title,
                'last_question_attempted'    => $plan->quizzes->sortByDesc('created_at')->first()?->title,
                'last_login'                 => $plan->student?->last_login_at,
                'last_study_session'         => $plan->sessions->first()?->start_time?->toIso8601String(),
                'study_duration'             => $totalStudyMinutes,
                'consecutive_study_streak'   => $plan->current_streak ?? 0,
                'targets'                    => $plan->targets ?? [],
                'availabilities'             => $plan->availabilities ?? [],
                'tasks'                      => $plan->tasks->toArray(),
                'learning_timeline'          => $timeline,
            ],
        ]);
    }

    // ──────────────────────────────────────────────
    //  STORE — POST /admin/study-plans
    // ──────────────────────────────────────────────

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id'           => 'required|exists:users,id',
            'purpose'              => 'required|string|max:255',
            'purpose_label'        => 'nullable|string|max:255',
            'exam_type'            => 'nullable|string|max:255',
            'exam_date'            => 'nullable|date',
            'target_duration_days' => 'nullable|integer|min:1',
            'start_date'           => 'nullable|date',
            'expected_completion_date' => 'nullable|date',
            'selected_courses'     => 'nullable|array',
            'selected_courses.*'   => 'string',
            'daily_study_goal'     => 'nullable|integer|min:0',
        ]);

        $validated['status'] = 'active';
        $validated['current_progress'] = 0;
        $validated['duration_days'] = $validated['target_duration_days'] ?? 30;

        $plan = StudyPlan::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Study plan created successfully',
            'data'    => $plan,
        ], 201);
    }

    // ──────────────────────────────────────────────
    //  UPDATE — PUT /admin/study-plans/{id}
    // ──────────────────────────────────────────────

    public function update(Request $request, int $id): JsonResponse
    {
        $plan = StudyPlan::findOrFail($id);

        $validated = $request->validate([
            'purpose'              => 'sometimes|string|max:255',
            'purpose_label'        => 'nullable|string|max:255',
            'exam_type'            => 'nullable|string|max:255',
            'exam_date'            => 'nullable|date',
            'target_duration_days' => 'nullable|integer|min:1',
            'start_date'           => 'nullable|date',
            'expected_completion_date' => 'nullable|date',
            'status'               => 'sometimes|in:active,completed,paused,cancelled,expired',
            'current_progress'     => 'sometimes|integer|min:0|max:100',
            'selected_courses'     => 'nullable|array',
            'daily_study_goal'     => 'nullable|integer|min:0',
        ]);

        $plan->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Study plan updated successfully',
            'data'    => $plan,
        ]);
    }

    // ──────────────────────────────────────────────
    //  DESTROY — DELETE /admin/study-plans/{id}
    // ──────────────────────────────────────────────

    public function destroy(int $id): JsonResponse
    {
        $plan = StudyPlan::findOrFail($id);
        $plan->tasks()->delete();
        $plan->sessions()->delete();
        $plan->quizzes()->delete();
        $plan->delete();

        return response()->json([
            'success' => true,
            'message' => 'Study plan deleted successfully',
        ]);
    }

    // ──────────────────────────────────────────────
    //  ANALYTICS — GET /admin/study/analytics
    //  Also handles: GET /study-plans/statistics, GET /admin/study/statistics
    // ──────────────────────────────────────────────

    public function analytics(): JsonResponse
    {
        $data = Cache::remember('study_plan_analytics', $this->cacheTtl, function () {
            return $this->buildAnalytics();
        });

        return response()->json([
            'success' => true,
            'message' => 'Success',
            'data'    => $data,
        ]);
    }

    protected function buildAnalytics(): array
    {
        $activePlans   = StudyPlan::where('status', 'active')->count();
        $completedPlans = StudyPlan::where('status', 'completed')->count();
        $studentsStudying = StudyPlan::where('status', 'active')
            ->distinct('student_id')
            ->count('student_id');

        // Average completion rate across all plans that have started
        $avgCompletion = StudyPlan::whereNotNull('current_progress')
            ->where('current_progress', '>', 0)
            ->avg('current_progress');

        // Average daily study time (minutes) — from sessions
        $avgDailyTime = StudySession::where('created_at', '>=', now()->subDays(30))
            ->avg('duration_minutes');

        // Most studied courses — from study plan purposes
        $mostStudied = StudyPlan::select([
                'purpose',
                DB::raw('COUNT(id) as count'),
            ])
            ->whereNotNull('purpose')
            ->groupBy('purpose')
            ->orderByDesc('count')
            ->limit(10)
            ->get()
            ->map(fn ($item) => [
                'name'  => $item->purpose,
                'count' => (int) $item->count,
            ])
            ->toArray();

        // Most skipped/non-completed topics — from tasks
        $mostSkipped = StudyPlanTask::select([
                'title',
                DB::raw('COUNT(id) as count'),
            ])
            ->where('status', '!=', 'completed')
            ->groupBy('title')
            ->orderByDesc('count')
            ->limit(10)
            ->get()
            ->map(fn ($item) => [
                'name'  => $item->title,
                'count' => (int) $item->count,
            ])
            ->toArray();

        // Topics missing content — count of tasks without associated questions
        $topicsMissingContent = StudyPlanTask::whereNull('questions_count')
            ->orWhere('questions_count', 0)
            ->count();

        $totalTopics = StudyPlanTask::count();
        $withNotes   = StudyPlanTask::whereNotNull('study_note_id')
            ->orWhere('has_study_notes', true)
            ->count();

        return [
            'active_plans'              => $activePlans,
            'completed_plans'           => $completedPlans,
            'students_studying'         => $studentsStudying,
            'average_completion_rate'   => round($avgCompletion ?: 0, 1),
            'average_daily_study_time'  => round($avgDailyTime ?: 0, 1),
            'most_studied_courses'      => $mostStudied,
            'most_skipped_topics'       => $mostSkipped,
            'topics_missing_content'    => $topicsMissingContent,
            'total_topics'              => $totalTopics,
            'topics_with_study_notes'   => $withNotes,
        ];
    }

    // ──────────────────────────────────────────────
    //  TASKS — CRUD for tasks within a study plan
    // ──────────────────────────────────────────────

    public function tasksIndex(int $planId): JsonResponse
    {
        $tasks = StudyPlanTask::where('study_plan_id', $planId)
            ->orderBy('order')
            ->orderBy('scheduled_date')
            ->get()
            ->toArray();

        return response()->json([
            'success' => true,
            'data'    => $tasks,
        ]);
    }

    public function tasksStore(Request $request, int $planId): JsonResponse
    {
        $plan = StudyPlan::findOrFail($planId);

        $validated = $request->validate([
            'title'          => 'required|string|max:255',
            'description'    => 'nullable|string',
            'scheduled_date' => 'nullable|date',
            'start_time'     => 'nullable|date_format:H:i',
            'end_time'       => 'nullable|date_format:H:i',
            'order'          => 'nullable|integer|min:0',
            'task_type'      => 'nullable|string|max:50',
        ]);

        $validated['study_plan_id'] = $planId;
        $task = StudyPlanTask::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Task created successfully',
            'data'    => $task,
        ], 201);
    }

    // ──────────────────────────────────────────────
    //  SESSIONS — GET /admin/study-plans/{planId}/sessions
    // ──────────────────────────────────────────────

    public function sessionsIndex(int $planId): JsonResponse
    {
        $sessions = StudySession::where('study_plan_id', $planId)
            ->orderBy('start_time', 'desc')
            ->limit(50)
            ->get()
            ->toArray();

        return response()->json([
            'success' => true,
            'data'    => $sessions,
        ]);
    }

    // ──────────────────────────────────────────────
    //  HELPERS
    // ──────────────────────────────────────────────

    /**
     * Format a single study plan row into the frontend's expected shape.
     */
    protected function formatStudyPlan($plan): array
    {
        // Determine department data
        $department = null;
        if ($plan->relationLoaded('department') && $plan->department) {
            $department = [
                'id'   => $plan->department->id,
                'name' => $plan->department->name,
            ];
        } elseif ($plan->department_id && $plan->department_name) {
            $department = [
                'id'   => (int) $plan->department_id,
                'name' => $plan->department_name,
            ];
        }

        return [
            'id'                       => $plan->id,
            'student_id'               => $plan->student_id,
            'student_name'             => $plan->student?->name ?? $plan->student_name,
            'student'                  => $plan->relationLoaded('student') && $plan->student ? [
                'id'         => $plan->student->id,
                'name'       => $plan->student->name,
                'email'      => $plan->student->email,
                'university' => $plan->student->university,
            ] : null,
            'department'               => $department,
            'department_id'            => $department ? $department['id'] : $plan->department_id,
            'institution'              => $plan->institution,
            'purpose'                  => $plan->purpose,
            'purpose_label'            => $plan->purpose_label ?? $plan->purpose,
            'exam_type'                => $plan->exam_type,
            'target_duration_days'     => $plan->target_duration_days,
            'duration_days'            => $plan->duration_days ?? $plan->target_duration_days,
            'start_date'               => $plan->start_date ? (is_string($plan->start_date) ? $plan->start_date : $plan->start_date->toIso8601String()) : null,
            'created_at'               => $plan->created_at ? (is_string($plan->created_at) ? $plan->created_at : $plan->created_at->toIso8601String()) : null,
            'expected_completion_date' => $plan->expected_completion_date ? (is_string($plan->expected_completion_date) ? $plan->expected_completion_date : $plan->expected_completion_date->toIso8601String()) : null,
            'exam_date'                => $plan->exam_date ? (is_string($plan->exam_date) ? $plan->exam_date : $plan->exam_date->toIso8601String()) : null,
            'current_progress'         => $plan->current_progress ?? $plan->progress ?? 0,
            'progress'                 => $plan->progress ?? $plan->current_progress ?? 0,
            'completed_topics'         => $plan->completed_tasks ?? $plan->completed_topics ?? 0,
            'completed_tasks'          => $plan->completed_tasks ?? $plan->completed_topics ?? 0,
            'remaining_topics'         => $plan->remaining_tasks ?? $plan->remaining_topics ?? 0,
            'remaining_tasks'          => $plan->remaining_tasks ?? $plan->remaining_topics ?? 0,
            'status'                   => $plan->status,
            'status_label'             => $plan->status_label ?? ucfirst($plan->status),
            'last_activity'            => $plan->updated_at ? (is_string($plan->updated_at) ? $plan->updated_at : $plan->updated_at->toIso8601String()) : null,
            'updated_at'               => $plan->updated_at ? (is_string($plan->updated_at) ? $plan->updated_at : $plan->updated_at->toIso8601String()) : null,
            'stream'                   => $plan->stream,
        ];
    }

    /**
     * Build a learning timeline from a study plan's tasks, grouped by
     * course → chapter → topic hierarchy.
     */
    protected function buildTimeline($plan): array
    {
        $groups = [];
        foreach ($plan->tasks as $task) {
            $courseName  = $task->course_name ?? 'General';
            $chapterName = $task->chapter_name ?? 'General';

            if (!isset($groups[$courseName])) {
                $groups[$courseName] = [
                    'id'       => $task->course_id ?? 0,
                    'name'     => $courseName,
                    'type'     => 'course',
                    'children' => [],
                ];
            }

            $chapterKey = $courseName . '::' . $chapterName;
            if (!isset($groups[$courseName]['childrenMap'][$chapterKey])) {
                $groups[$courseName]['children'][] = [
                    'id'       => $task->chapter_id ?? 0,
                    'name'     => $chapterName,
                    'type'     => 'chapter',
                    'children' => [],
                ];
                $groups[$courseName]['childrenMap'][$chapterKey] = count($groups[$courseName]['children']) - 1;
            }

            $chapterIdx = $groups[$courseName]['childrenMap'][$chapterKey];
            $topic = [
                'id'                        => $task->id,
                'name'                      => $task->title,
                'type'                      => 'topic',
                'completed'                 => $task->status === 'completed',
                'completed_date'            => $task->completed_at?->toIso8601String(),
                'progress_percentage'       => $task->status === 'completed' ? 100 : 0,
                'questions_completed'       => $task->questions_answered ?? 0,
                'study_note_available'      => !is_null($task->study_note_id) || ($task->has_study_notes ?? false),
                'questions_count'           => $task->questions_count ?? 0,
                'average_score'             => $task->average_score,
                'estimated_reading_time'    => $task->estimated_reading_time,
                'course_id'                 => $task->course_id,
                'chapter_id'                => $task->chapter_id,
                'topic_id'                  => $task->topic_id,
                'subtopic_id'               => $task->subtopic_id,
                'study_note_id'             => $task->study_note_id,
            ];
            $groups[$courseName]['children'][$chapterIdx]['children'][] = $topic;
        }

        // Remove the temporary `childrenMap` key
        $result = [];
        foreach ($groups as $group) {
            unset($group['childrenMap']);
            // Sort children (chapters) by the first child's order
            usort($group['children'], fn ($a, $b) => ($a['children'][0]['id'] ?? 0) <=> ($b['children'][0]['id'] ?? 0));
            $result[] = $group;
        }

        return $result;
    }
}
