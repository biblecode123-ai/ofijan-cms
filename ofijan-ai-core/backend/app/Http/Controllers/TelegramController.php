<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\ChannelTak;
use App\Models\TelegramAnswer;
use App\Models\Blog;
use App\Models\Question;
use App\Models\Exam;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class TelegramController extends Controller
{
    private $botToken;
    private $apiUrl;

    public function __construct()
    {
        $this->botToken = env('TELEGRAM_BOT_TOKEN');
        $this->apiUrl = "https://api.telegram.org/bot{$this->botToken}";
    }

    /**
     * Handle Telegram webhook
     */
    public function handleWebhook(Request $request)
    {
        $update = $request->json();
        
        Log::info('Telegram webhook received', ['update' => $update]);

        if (isset($update['message'])) {
            $this->handleMessage($update['message']);
        }

        return response()->json(['status' => 'ok']);
    }

    /**
     * Handle incoming messages
     */
    private function handleMessage($message)
    {
        $chatId = $message['chat']['id'];
        $text = trim($message['text'] ?? '');

        // Handle /start command with code
        if (strpos($text, '/start') === 0) {
            $this->handleStartCommand($chatId, $text);
            return;
        }

        // Handle /exam command
        if ($text === '/exam') {
            $this->handleExamCommand($chatId);
            return;
        }

        // Handle exam answers
        if (!$this->isCommand($text)) {
            $this->handleExamAnswer($chatId, $text);
        }
    }

    /**
     * Handle /start command with authentication code
     */
    private function handleStartCommand($chatId, $text)
    {
        // Extract code from /start command
        $code = null;
        if (preg_match('/\/start\s+(\d{5})/', $text, $matches)) {
            $code = $matches[1];
        }

        if (!$code) {
            $this->sendMessage($chatId, "❌ Invalid format. Use: /start 12345");
            return;
        }

        // Find user with this code
        $user = User::where('telegram_code', $code)->first();

        if (!$user) {
            $this->sendMessage($chatId, "❌ Invalid code. Please check your code and try again.");
            return;
        }

        // Link Telegram account
        $user->telegram_id = $chatId;
        $user->telegram_code = null;
        $user->save();

        $this->sendMessage($chatId, "✅ Telegram account linked successfully! You can now use /exam to get questions.");
    }

    /**
     * Handle /exam command
     */
    private function handleExamCommand($chatId)
    {
        // Find user by telegram_id
        $user = User::where('telegram_id', $chatId)->first();

        if (!$user) {
            $this->sendMessage($chatId, "❌ Account not linked. Please link your account first using /start 12345");
            return;
        }

        // Check if user is premium
        $examType = $user->is_premium ? 'premium' : 'free';
        
        // Get appropriate exam
        $exam = Exam::where('type', $examType)->with('questions')->first();

        if (!$exam) {
            $this->sendMessage($chatId, "❌ No exam available. Please try again later.");
            return;
        }

        // Format and send questions
        $message = "📝 *{$exam->title}*\n\n";
        $message .= "📊 *Type:* " . ucfirst($examType) . "\n";
        $message .= "⏱️ *Time:* {$exam->total_time} minutes\n";
        $message .= "💯 *Points:* {$exam->points_per_question} per question\n\n";

        foreach ($exam->questions as $index => $question) {
            $questionNumber = $index + 1;
            $message .= "*{$questionNumber}.* {$question->question_text}\n\n";
            
            if ($question->question_type === 'multiple_choice') {
                $options = json_decode($question->options, true);
                foreach ($options as $optionIndex => $option) {
                    $letter = chr(65 + $optionIndex); // A, B, C, D
                    $message .= "   {$letter}. {$option}\n";
                }
            }
            $message .= "\n";
        }

        $message .= "\n💬 *Reply with your answers (e.g., 1:A, 2:B, 3:C)*";

        $this->sendMessage($chatId, $message);
    }

    /**
     * Handle exam answers
     */
    private function handleExamAnswer($chatId, $answerText)
    {
        // Find user by telegram_id
        $user = User::where('telegram_id', $chatId)->first();

        if (!$user) {
            return; // Ignore if user not linked
        }

        // Simple answer parsing (e.g., "1:A" or "A")
        if (preg_match('/(\d+):?([A-D])/', $answerText, $matches)) {
            $questionId = $matches[1];
            $answer = $matches[2];
        } elseif (preg_match('/^([A-D])$/', $answerText, $matches)) {
            // This is basic - we'll need to track current question context
            // For now, save as general answer
            $answer = $matches[1];
            $questionId = null; // Will need improvement
        } else {
            return; // Invalid format
        }

        // Save answer
        TelegramAnswer::create([
            'telegram_id' => $chatId,
            'question_id' => $questionId,
            'answer' => $answer
        ]);

        $this->sendMessage($chatId, "✅ Answer saved! Keep going...");
    }

    /**
     * Send message to Telegram
     */
    public function sendMessage($chatId, $text)
    {
        $data = [
            'chat_id' => $chatId,
            'text' => $text,
            'parse_mode' => 'HTML'
        ];

        return Http::post("{$this->apiUrl}/sendMessage", $data);
    }

    /**
     * Auto-distribute blog posts to Telegram channels
     */
    public function distributeBlog($blogId)
    {
        $blog = Blog::find($blogId);
        
        if (!$blog) {
            Log::error('Blog not found for distribution', ['blog_id' => $blogId]);
            return false;
        }

        // Find matching channel
        $channel = ChannelTak::where('category_id', $blog->category_id)
            ->where('is_active', true)
            ->first();

        if (!$channel) {
            Log::info('No channel found for blog', ['blog_id' => $blogId, 'category_id' => $blog->category_id]);
            return false; // Fail silently as requested
        }

        // Format message
        $message = "📝 *{$blog->title}*\n\n";
        $message .= Str::limit(strip_tags($blog->content), 200, '...') . "\n\n";
        
        if ($blog->featured_image) {
            $message .= "🖼️ [Read More](" . url('/blog/' . $blog->slug) . ")";
        } else {
            $message .= "📖 [Read More](" . url('/blog/' . $blog->slug) . ")";
        }

        // Send to channel
        $result = $this->sendMessage($channel->channel_id, $message);
        
        if ($result) {
            Log::info('Blog distributed to Telegram', [
                'blog_id' => $blogId, 
                'channel' => $channel->name
            ]);
            return true;
        }

        Log::error('Failed to distribute blog to Telegram', [
            'blog_id' => $blogId, 
            'channel' => $channel->name
        ]);
        return false;
    }

    /**
     * Generate 5-digit authentication code
     */
    public static function generateAuthCode()
    {
        return str_pad(random_int(0, 99999), 5, '0', STR_PAD_LEFT);
    }

    /**
     * Returns an HTTP status, not a message, so the client can toast live.
     */
    public function testConnection(int $departmentId)
    {
        $department = ChannelTak::find($departmentId);

        if (! $department) {
            return response()->json(['ok' => false], 404);
        }

        $token = $department->telegram_bot_token ?? env('TELEGRAM_BOT_TOKEN');

        if (! $token) {
            return response()->json(['ok' => false], 400);
        }

        // Only an HTTP status is returned. The Vue page toasts from it.
        try {
            $response = Http::get("{$this->apiUrl}/getMe")->throw();
            $result = $response->json();

            if (! $result['ok']) {
                return response()->json(['ok' => false], 400);
            }

            return response()->json(['ok' => true], 200);
        } catch (\Illuminate\Http\Client\Exceptions\HttpException $e) {
            return response()->json(['ok' => false], 400);
        } catch (\Throwable $e) {
            Log::warning('Telegram testConnection failed', ['departmentId' => $departmentId, 'error' => $e->getMessage()]);
            return response()->json(['ok' => false], 400);
        }
    }

    /**
     * Check if text is a command
     */
    private function isCommand($text)
    {
        return strpos($text, '/') === 0;
    }
}
