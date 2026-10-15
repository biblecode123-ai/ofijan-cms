<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Carbon\Carbon;

class TelegramPostsController extends Controller
{
    /**
     * Display a listing of scheduled and published Telegram posts.
     */
    public function index(Request $request)
    {
        $query = DB::table('telegram_posts')->orderBy('created_at', 'desc');

        if ($request->has('status') && $request->status !== 'all') {
            $query->where('status', $request->status);
        }

        if ($request->has('department_id')) {
            $query->where('department_id', $request->department_id);
        }

        $perPage = (int) $request->get('limit', 15);
        $posts = $query->paginate($perPage);

        return response()->json([
            'ok' => true,
            'success' => true,
            'data' => $posts->items(),
            'pagination' => [
                'current_page' => $posts->currentPage(),
                'last_page' => $posts->lastPage(),
                'per_page' => $posts->perPage(),
                'total' => $posts->total(),
            ],
        ]);
    }

    /**
     * Store a newly created post.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'chat_id' => 'required|string|max:128',
            'message' => 'nullable|string',
            'department_id' => 'nullable|integer',
            'post_type' => 'nullable|string|in:message,quiz',
            'poll_options' => 'nullable|array',
            'correct_option_id' => 'nullable|integer',
            'scheduled_at' => 'nullable|date',
            'timezone' => 'nullable|string',
            'status' => 'nullable|string|in:draft,scheduled',
        ]);

        $status = $validated['status'] ?? 'scheduled';
        $scheduledAt = !empty($validated['scheduled_at'])
            ? Carbon::parse($validated['scheduled_at'])->toIso8601String()
            : Carbon::now()->toIso8601String();

        $id = DB::table('telegram_posts')->insertGetId([
            'title' => $validated['title'],
            'chat_id' => $validated['chat_id'],
            'message' => $validated['message'] ?? '',
            'department_id' => $validated['department_id'] ?? null,
            'post_type' => $validated['post_type'] ?? 'message',
            'poll_options' => isset($validated['poll_options']) ? json_encode($validated['poll_options']) : null,
            'correct_option_id' => $validated['correct_option_id'] ?? 0,
            'scheduled_at' => $scheduledAt,
            'timezone' => $validated['timezone'] ?? 'Africa/Addis_Ababa',
            'status' => $status,
            'retry_count' => 0,
            'created_at' => Carbon::now(),
            'updated_at' => Carbon::now(),
        ]);

        $post = DB::table('telegram_posts')->where('id', $id)->first();
        return response()->json([
            'ok' => true,
            'success' => true,
            'data' => $post,
            'message' => 'Post created successfully',
        ], 201);
    }

    /**
     * Update an existing scheduled post.
     */
    public function update(Request $request, $id)
    {
        $post = DB::table('telegram_posts')->where('id', $id)->first();
        if (!$post) {
            return response()->json(['ok' => false, 'error' => 'Post not found'], 404);
        }

        if ($post->status === 'published') {
            return response()->json(['ok' => false, 'error' => 'Cannot edit an already published post'], 400);
        }

        $updates = ['updated_at' => Carbon::now()];
        if ($request->has('title')) $updates['title'] = $request->title;
        if ($request->has('chat_id')) $updates['chat_id'] = $request->chat_id;
        if ($request->has('message')) $updates['message'] = $request->message;
        if ($request->has('post_type')) $updates['post_type'] = $request->post_type;
        if ($request->has('poll_options')) $updates['poll_options'] = json_encode($request->poll_options);
        if ($request->has('correct_option_id')) $updates['correct_option_id'] = $request->correct_option_id;
        if ($request->has('department_id')) $updates['department_id'] = $request->department_id;
        if ($request->has('timezone')) $updates['timezone'] = $request->timezone;

        if ($request->has('scheduled_at')) {
            $updates['scheduled_at'] = Carbon::parse($request->scheduled_at)->toIso8601String();
            if ($post->status === 'failed') {
                $updates['status'] = 'scheduled';
                $updates['retry_count'] = 0;
                $updates['error_message'] = null;
            }
        }

        if ($request->has('status')) {
            $updates['status'] = $request->status;
        }

        DB::table('telegram_posts')->where('id', $id)->update($updates);

        $updated = DB::table('telegram_posts')->where('id', $id)->first();
        return response()->json([
            'ok' => true,
            'success' => true,
            'data' => $updated,
            'message' => 'Post updated successfully',
        ]);
    }

    /**
     * Cancel scheduled publication.
     */
    public function cancel($id)
    {
        $affected = DB::table('telegram_posts')
            ->where('id', $id)
            ->whereIn('status', ['scheduled', 'draft', 'failed'])
            ->update([
                'status' => 'canceled',
                'updated_at' => Carbon::now(),
            ]);

        if (!$affected) {
            return response()->json(['ok' => false, 'error' => 'Cannot cancel this post'], 400);
        }

        return response()->json(['ok' => true, 'success' => true, 'message' => 'Post canceled']);
    }

    /**
     * Retry failed publication.
     */
    public function retry($id)
    {
        $affected = DB::table('telegram_posts')
            ->where('id', $id)
            ->update([
                'status' => 'scheduled',
                'error_message' => null,
                'retry_count' => 0,
                'next_retry_at' => null,
                'scheduled_at' => Carbon::now()->toIso8601String(),
                'updated_at' => Carbon::now(),
            ]);

        return response()->json(['ok' => true, 'success' => true, 'message' => 'Post queued for retry']);
    }

    /**
     * Publish post immediately.
     */
    public function publishNow($id)
    {
        $post = DB::table('telegram_posts')->where('id', $id)->first();
        if (!$post) {
            return response()->json(['ok' => false, 'error' => 'Post not found'], 404);
        }

        $botToken = config('services.telegram.bot_token') ?? env('TELEGRAM_BOT_TOKEN');
        if (!$botToken) {
            return response()->json(['ok' => false, 'error' => 'Telegram Bot Token not configured on server'], 400);
        }

        $result = $this->sendTelegramMessage($post, $botToken);
        if ($result['success']) {
            DB::table('telegram_posts')->where('id', $id)->update([
                'status' => 'published',
                'telegram_message_id' => $result['message_id'] ?? null,
                'published_at' => Carbon::now(),
                'error_message' => null,
                'updated_at' => Carbon::now(),
            ]);
            return response()->json(['ok' => true, 'success' => true, 'message' => 'Post published immediately']);
        } else {
            DB::table('telegram_posts')->where('id', $id)->update([
                'status' => 'failed',
                'error_message' => $result['error'] ?? 'Publication failed',
                'updated_at' => Carbon::now(),
            ]);
            return response()->json(['ok' => false, 'error' => $result['error'] ?? 'Publication failed'], 502);
        }
    }

    /**
     * Delete post.
     */
    public function destroy($id)
    {
        DB::table('telegram_posts')->where('id', $id)->delete();
        return response()->json(['ok' => true, 'success' => true, 'message' => 'Post deleted']);
    }

    /**
     * Background Scheduler Handler — Process all due posts atomically.
     * Invoked via: php artisan telegram:process-scheduled-posts
     */
    public function processDuePosts()
    {
        $now = Carbon::now();
        $workerId = 'worker_' . getmypid() . '_' . uniqid();

        // Atomic claim using database transaction and row locking
        $duePosts = DB::transaction(function () use ($now, $workerId) {
            $posts = DB::table('telegram_posts')
                ->where('status', 'scheduled')
                ->where('scheduled_at', '<=', $now)
                ->where(function ($q) use ($now) {
                    $q->whereNull('next_retry_at')->orWhere('next_retry_at', '<=', $now);
                })
                ->lockForUpdate()
                ->limit(20)
                ->get();

            if ($posts->isNotEmpty()) {
                DB::table('telegram_posts')
                    ->whereIn('id', $posts->pluck('id'))
                    ->update([
                        'status' => 'processing',
                        'locked_at' => $now,
                        'locked_by' => $workerId,
                        'updated_at' => $now,
                    ]);
            }

            return $posts;
        });

        $botToken = config('services.telegram.bot_token') ?? env('TELEGRAM_BOT_TOKEN');
        $processed = 0;
        $published = 0;
        $failed = 0;

        foreach ($duePosts as $post) {
            $processed++;
            $result = $this->sendTelegramMessage($post, $botToken);

            if ($result['success']) {
                $published++;
                DB::table('telegram_posts')->where('id', $post->id)->update([
                    'status' => 'published',
                    'telegram_message_id' => $result['message_id'] ?? null,
                    'published_at' => Carbon::now(),
                    'error_message' => null,
                    'locked_at' => null,
                    'locked_by' => null,
                    'updated_at' => Carbon::now(),
                ]);
            } else {
                $failed++;
                $isPermanent = $this->isPermanentError($result['error'] ?? '');
                $retryCount = $post->retry_count + 1;

                if ($isPermanent || $retryCount >= ($post->max_retries ?? 3)) {
                    DB::table('telegram_posts')->where('id', $post->id)->update([
                        'status' => 'failed',
                        'error_message' => $result['error'],
                        'retry_count' => $retryCount,
                        'locked_at' => null,
                        'locked_by' => null,
                        'updated_at' => Carbon::now(),
                    ]);
                } else {
                    $backoffSeconds = pow(2, $retryCount) * 60;
                    DB::table('telegram_posts')->where('id', $post->id)->update([
                        'status' => 'scheduled',
                        'error_message' => $result['error'],
                        'retry_count' => $retryCount,
                        'next_retry_at' => Carbon::now()->addSeconds($backoffSeconds),
                        'locked_at' => null,
                        'locked_by' => null,
                        'updated_at' => Carbon::now(),
                    ]);
                }
            }
        }

        return [
            'processed' => $processed,
            'published' => $published,
            'failed' => $failed,
        ];
    }

    private function sendTelegramMessage($post, $botToken)
    {
        try {
            $pollOptions = is_string($post->poll_options) ? json_decode($post->poll_options, true) : $post->poll_options;

            if ($post->post_type === 'quiz' && !empty($pollOptions)) {
                $response = Http::timeout(15)->post("https://api.telegram.org/bot{$botToken}/sendPoll", [
                    'chat_id' => $post->chat_id,
                    'question' => $post->message ?: $post->title,
                    'options' => json_encode($pollOptions),
                    'type' => 'quiz',
                    'correct_option_id' => (int) ($post->correct_option_id ?? 0),
                    'is_anonymous' => false,
                    'explanation' => $post->explanation ?? null,
                ]);
            } else {
                $response = Http::timeout(15)->post("https://api.telegram.org/bot{$botToken}/sendMessage", [
                    'chat_id' => $post->chat_id,
                    'text' => $post->message ?: $post->title,
                    'parse_mode' => 'Markdown',
                ]);
            }

            $data = $response->json();
            if ($response->successful() && ($data['ok'] ?? false)) {
                return [
                    'success' => true,
                    'message_id' => $data['result']['message_id'] ?? null,
                ];
            }

            return [
                'success' => false,
                'error' => $data['description'] ?? 'Telegram API error: HTTP ' . $response->status(),
            ];
        } catch (\Exception $e) {
            return [
                'success' => false,
                'error' => $e->getMessage(),
            ];
        }
    }

    private function isPermanentError(string $error): bool
    {
        $lower = strtolower($error);
        return str_contains($lower, 'chat not found') ||
               str_contains($lower, 'unauthorized') ||
               str_contains($lower, 'bot was blocked') ||
               str_contains($lower, 'user is deactivated') ||
               str_contains($lower, 'have no rights') ||
               str_contains($lower, 'can\'t parse entities');
    }
}
