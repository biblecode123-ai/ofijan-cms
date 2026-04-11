# Laravel Image Storage Implementation

## Backend Changes (Laravel)

### 1. Update QuestionController.php

Add this helper method and update the store/update methods:

```php
<?php

namespace App\Http\Controllers;

use App\Models\Question;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class QuestionController extends Controller
{
    /**
     * Store a newly created question.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'question_text' => 'required|string',
            'question_type' => 'required|string',
            'exam_id' => 'nullable|integer',
            'topic_id' => 'nullable|integer',
            'points' => 'nullable|integer',
            'explanation' => 'nullable|string',
            'question_image' => 'nullable|string', // Base64 or path
        ]);

        // Handle base64 image upload
        if (!empty($validated['question_image']) && $this->isBase64Image($validated['question_image'])) {
            $validated['question_image'] = $this->saveBase64Image($validated['question_image']);
        }

        $question = Question::create($validated);

        return response()->json($question, 201);
    }

    /**
     * Update the specified question.
     */
    public function update(Request $request, Question $question)
    {
        $validated = $request->validate([
            'question_text' => 'sometimes|string',
            'question_type' => 'sometimes|string',
            'points' => 'nullable|integer',
            'explanation' => 'nullable|string',
            'question_image' => 'nullable|string',
        ]);

        // Handle base64 image upload
        if (!empty($validated['question_image']) && $this->isBase64Image($validated['question_image'])) {
            // Delete old image if exists
            if ($question->question_image && !str_starts_with($question->question_image, 'data:')) {
                $oldPath = str_replace('/storage/', '', $question->question_image);
                Storage::disk('public')->delete($oldPath);
            }
            $validated['question_image'] = $this->saveBase64Image($validated['question_image']);
        }

        $question->update($validated);

        return response()->json($question);
    }

    /**
     * Check if string is base64 encoded image
     */
    private function isBase64Image(string $str): bool
    {
        return str_starts_with($str, 'data:image');
    }

    /**
     * Save base64 image to storage and return path
     */
    private function saveBase64Image(string $base64Image): string
    {
        // Extract image data
        $imageParts = explode(";base64,", $base64Image);
        $imageTypeAux = explode("image/", $imageParts[0]);
        $imageType = $imageTypeAux[1] ?? 'png';
        
        // Decode base64
        $imageBase64 = base64_decode($imageParts[1]);
        
        // Generate unique filename
        $fileName = 'question_' . time() . '_' . Str::random(10) . '.' . $imageType;
        $filePath = 'questions/' . $fileName;
        
        // Store file
        Storage::disk('public')->put($filePath, $imageBase64);
        
        // Return public URL path
        return '/storage/' . $filePath;
    }

    /**
     * Delete question and its image
     */
    public function destroy(Question $question)
    {
        // Delete image file if exists
        if ($question->question_image && !str_starts_with($question->question_image, 'data:')) {
            $path = str_replace('/storage/', '', $question->question_image);
            Storage::disk('public')->delete($path);
        }

        $question->delete();
        return response()->json(['message' => 'Question deleted successfully']);
    }
}
```

### 2. Update Database Migration

```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('questions', function (Blueprint $table) {
            // Change from string/text to longText to store paths or keep base64
            $table->longText('question_image')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('questions', function (Blueprint $table) {
            $table->string('question_image')->nullable()->change();
        });
    }
};
```

Run migration:
```bash
php artisan make:migration update_question_image_column_to_longtext
php artisan migrate
```

### 3. Create Storage Link

```bash
php artisan storage:link
```

### 4. Update CORS/config to serve images

Ensure `/storage` route is accessible in `config/filesystems.php`:

```php
'public' => [
    'driver' => 'local',
    'root' => storage_path('app/public'),
    'url' => env('APP_URL').'/storage',
    'visibility' => 'public',
    'throw' => false,
],
```

## Frontend (No Changes Needed)

The frontend already sends base64. The backend now:
1. Detects base64 input
2. Converts to file
3. Saves to `/storage/app/public/questions/`
4. Stores path `/storage/questions/filename.jpg` in DB

## API Response Format

Questions now return:
```json
{
  "id": 1,
  "question_text": "What is 2+2?",
  "question_image": "/storage/questions/question_1699999999_abc123.jpg",
  "question_type": "multiple_choice"
}
```

Access image via: `https://ofijan.barakaagroplc.com/storage/questions/question_1699999999_abc123.jpg`
