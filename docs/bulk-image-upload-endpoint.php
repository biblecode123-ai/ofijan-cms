<?php

namespace App\Http\Controllers\Api\V1\Question;

use App\Http\Controllers\Controller;
use App\Models\Question;
use App\Models\Milestone;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

/**
 * BULK IMAGE UPLOAD ENDPOINT FOR QUESTIONCONTROLLER.PHP
 * 
 * Add this method to: app/Http/Controllers/Api/V1/Question/QuestionController.php
 * 
 * This endpoint handles bulk upload of images for image-based exams.
 * Each image creates a separate question record.
 */
class QuestionController extends Controller
{
    /**
     * Bulk upload images for image-based questions
     */
    public function bulkImageUpload(Request $request): JsonResponse
    {
    $validator = Validator::make($request->all(), [
        'images' => 'required|array|min:1',
        'images.*' => 'required|image|max:10240|mimes:jpg,jpeg,png,webp',
        'exam_id' => 'required|integer|exists:exams,id',
        'question_type' => 'required|in:multiple_choice,true_false,essay,blank',
        'question_text' => 'required|string',
        'points' => 'nullable|integer|min:1',
    ]);

    if ($validator->fails()) {
        return $this->validationErrorResponse($validator->errors()->toArray());
    }

    try {
        $result = DB::transaction(function () use ($request) {
            $examId = $request->input('exam_id');
            $questionType = $request->input('question_type', 'multiple_choice');
            $questionText = $request->input('question_text', '[Image-based question]');
            $points = $request->input('points', 1);
            $images = $request->file('images');
            $userId = $request->user()?->id;

            // Get current max order number for this exam
            $currentMaxOrder = DB::table('exam_questions')
                ->where('exam_id', $examId)
                ->max('order_number') ?? 0;

            // Get or create default topic
            $topic = \App\Models\Topic::firstOrCreate(
                ['topic_name' => 'General'],
                ['subject' => null, 'description' => null, 'is_active' => true]
            );

            $createdQuestions = [];
            $failedImages = [];

            foreach ($images as $index => $image) {
                if (!($image instanceof \Illuminate\Http\UploadedFile)) {
                    $failedImages[] = [
                        'index' => $index,
                        'filename' => 'unknown',
                        'error' => 'Invalid file'
                    ];
                    continue;
                }

                try {
                    // Create question record
                    $question = Question::create([
                        'question_text' => $questionText,
                        'question_type' => $questionType,
                        'exam_id' => $examId,
                        'topic_id' => $topic->id,
                        'created_by' => $userId,
                        'points' => $points,
                        'approved' => true,
                        'order_number' => $currentMaxOrder + $index + 1,
                    ]);

                    // Upload image using ImageService
                    $imagePath = $this->imageService->uploadQuestionImage($image, $question->id);

                    // Update question with image path
                    $question->update(['question_image' => $imagePath]);

                    // Attach question to exam
                    DB::table('exam_questions')->insert([
                        'exam_id' => $examId,
                        'question_id' => $question->id,
                        'order_number' => $currentMaxOrder + $index + 1,
                        'points' => $points,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);

                    // Update milestone
                    try {
                        Milestone::where('encoder_id', $userId)
                            ->where('target_type', 'questions')
                            ->where('status', 'active')
                            ->whereDate('period_start', '<=', now())
                            ->whereDate('period_end', '>=', now())
                            ->increment('current_count');
                    } catch (\Exception $e) {
                        Log::warning('Milestone increment failed: '.$e->getMessage());
                    }

                    $createdQuestions[] = [
                        'id' => $question->id,
                        'order_number' => $currentMaxOrder + $index + 1,
                        'image_path' => $imagePath,
                    ];

                } catch (\Exception $e) {
                    Log::error("Failed to create question for image {$index}: " . $e->getMessage());
                    $failedImages[] = [
                        'index' => $index,
                        'filename' => $image->getClientOriginalName(),
                        'error' => $e->getMessage()
                    ];
                }
            }

            return [
                'created_count' => count($createdQuestions),
                'failed_count' => count($failedImages),
                'created_questions' => $createdQuestions,
                'failed_images' => $failedImages,
            ];
        });

        if ($result['failed_count'] > 0) {
            return $this->successResponse($result, "Created {$result['created_count']} questions, {$result['failed_count']} failed");
        }

        return $this->createdResponse($result, "Successfully created {$result['created_count']} questions");

    } catch (\Exception $e) {
        Log::error('Bulk image upload failed: ' . $e->getMessage());
        return $this->serverErrorResponse('Failed to bulk upload images', $e);
    }
}
}

/**
 * ROUTE REGISTRATION
 * 
 * Add this route to: routes/api.php
 * 
 * Route::post('/questions/bulk-image-upload', [QuestionController::class, 'bulkImageUpload']);
 * 
 * Make sure it's within the auth:sanctum middleware group for authentication.
 */
