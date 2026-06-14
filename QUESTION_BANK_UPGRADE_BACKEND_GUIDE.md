# Question Bank System Upgrade - Backend Implementation Guide

## Overview
This document outlines the backend changes required for the Question Bank system upgrade. The frontend changes have been completed in the CMS.

## Database Changes Required

### 1. Add New Columns to Questions Table

Create a migration file: `database/migrations/YYYY_MM_DD_HHMMSS_add_curriculum_anchor_to_questions.php`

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
            // Primary curriculum anchor - nullable for backward compatibility
            $table->foreignId('sub_topic_id')->nullable()->after('topic_id')->constrained('sub_topics')->nullOnDelete();
            
            // Learning domain
            $table->enum('domain', ['cognitive', 'affective', 'psychomotor'])->nullable()->after('question_type');
            
            // Admin-controlled difficulty (replaces calculated difficulty_level)
            $table->enum('difficulty', ['easy', 'medium', 'hard'])->nullable()->after('domain');
            
            // Update question_type enum to match new values
            $table->dropColumn('question_type');
            $table->enum('question_type', ['mcq', 'true_false', 'short_answer', 'essay'])->after('question_text');
        });
    }

    public function down(): void
    {
        Schema::table('questions', function (Blueprint $table) {
            $table->dropForeign(['sub_topic_id']);
            $table->dropColumn(['sub_topic_id', 'domain', 'difficulty']);
            
            // Revert question_type enum
            $table->dropColumn('question_type');
            $table->enum('question_type', ['multiple_choice', 'true_false', 'essay', 'blank', 'matching'])->after('question_text');
        });
    }
};
```

### 2. Add Database Indexes

Create a migration file: `database/migrations/YYYY_MM_DD_HHMMSS_add_question_performance_indexes.php`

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
            $table->index('sub_topic_id');
            $table->index('domain');
            $table->index('difficulty');
            $table->index('question_type');
        });
    }

    public function down(): void
    {
        Schema::table('questions', function (Blueprint $table) {
            $table->dropIndex(['sub_topic_id']);
            $table->dropIndex(['domain']);
            $table->dropIndex(['difficulty']);
            $table->dropIndex(['question_type']);
        });
    }
};
```

### 3. Create Question Settings Table

Create a migration file: `database/migrations/YYYY_MM_DD_HHMMSS_create_question_settings_table.php`

```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('question_settings', function (Blueprint $table) {
            $table->id();
            $table->integer('easy_threshold_percentage')->default(70);
            $table->integer('medium_threshold_percentage')->default(40);
            $table->boolean('auto_suggest_difficulty')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('question_settings');
    }
};
```

## Model Changes Required

### Update Question Model

File: `app/Models/Question.php`

```php
<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Question extends Model
{
    use HasFactory;

    protected $fillable = [
        'question_text',
        'question_image',
        'question_type',
        'exam_id',
        'topic_id',
        'sub_topic_id', // NEW
        'course_id', // Legacy (kept for backward compatibility)
        'chapter_id', // Legacy (kept for backward compatibility)
        'difficulty', // NEW: Admin-controlled
        'domain', // NEW
        'answer',
        'explanation',
        'points',
        'created_by',
        'approved',
        'group_id',
        'passage_id',
        'order_number',
    ];

    protected $casts = [
        'approved' => 'boolean',
        'question_text' => \App\Casts\ConditionalEncryption::class,
        'answer' => \App\Casts\ConditionalEncryption::class,
        'explanation' => \App\Casts\ConditionalEncryption::class,
    ];

    // NEW: SubTopic relationship (primary curriculum anchor)
    public function subTopic()
    {
        return $this->belongsTo(SubTopic::class, 'sub_topic_id');
    }

    // Keep legacy relationships for backward compatibility
    public function topic()
    {
        return $this->belongsTo(Topic::class, 'topic_id');
    }

    public function course()
    {
        return $this->belongsTo(Course::class);
    }

    public function chapter()
    {
        return $this->belongsTo(Chapter::class);
    }

    // ... keep all other existing relationships
}
```

### Create QuestionSettings Model

File: `app/Models/QuestionSettings.php`

```php
<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class QuestionSettings extends Model
{
    use HasFactory;

    protected $fillable = [
        'easy_threshold_percentage',
        'medium_threshold_percentage',
        'auto_suggest_difficulty',
    ];

    protected $casts = [
        'auto_suggest_difficulty' => 'boolean',
    ];
}
```

## API Endpoint Changes Required

### Update GET /api/questions Endpoint

File: `app/Http/Controllers/QuestionController.php`

```php
<?php

namespace App\Http\Controllers;

use App\Models\Question;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class QuestionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Question::query();
        
        // NEW: Support curriculum hierarchy filters with resolution logic
        if ($request->has('course_id')) {
            $courseId = $request->input('course_id');
            // Resolve to chapters → topics → sub_topics
            $chapterIds = \App\Models\Chapter::where('course_id', $courseId)->pluck('id');
            $topicIds = \App\Models\Topic::whereIn('chapter_id', $chapterIds)->pluck('id');
            $subTopicIds = \App\Models\SubTopic::whereIn('topic_id', $topicIds)->pluck('id');
            $query->whereIn('sub_topic_id', $subTopicIds);
        }
        
        if ($request->has('chapter_id')) {
            $chapterId = $request->input('chapter_id');
            // Resolve to topics → sub_topics
            $topicIds = \App\Models\Topic::where('chapter_id', $chapterId)->pluck('id');
            $subTopicIds = \App\Models\SubTopic::whereIn('topic_id', $topicIds)->pluck('id');
            $query->whereIn('sub_topic_id', $subTopicIds);
        }
        
        if ($request->has('topic_id')) {
            $topicId = $request->input('topic_id');
            // Resolve to sub_topics
            $subTopicIds = \App\Models\SubTopic::where('topic_id', $topicId)->pluck('id');
            $query->whereIn('sub_topic_id', $subTopicIds);
        }
        
        if ($request->has('sub_topic_id')) {
            $query->where('sub_topic_id', $request->input('sub_topic_id'));
        }
        
        // NEW: Support new filters
        if ($request->has('domain')) {
            $query->where('domain', $request->input('domain'));
        }
        
        if ($request->has('difficulty')) {
            $query->where('difficulty', $request->input('difficulty'));
        }
        
        if ($request->has('question_type')) {
            $query->where('question_type', $request->input('question_type'));
        }
        
        // Search filter
        if ($request->has('search')) {
            $searchTerm = $request->input('search');
            $query->where('question_text', 'like', "%{$searchTerm}%");
        }
        
        // NEW: Eager loading to prevent N+1 queries
        $query->with([
            'subTopic.topic.chapter.course', // Full curriculum hierarchy
            'exam',
            'topic',
            'course',
            'chapter',
            'options',
            'matchingPairs',
        ]);
        
        // Server-side pagination
        $perPage = $request->input('limit', 20);
        $page = $request->input('page', 1);
        
        $questions = $query->paginate($perPage, ['*'], 'page', $page);
        
        return response()->json([
            'data' => $questions->items(),
            'meta' => [
                'current_page' => $questions->currentPage(),
                'per_page' => $questions->perPage(),
                'total' => $questions->total(),
                'last_page' => $questions->lastPage(),
            ],
        ]);
    }
    
    // ... keep all other existing methods
}
```

## Route Changes Required

File: `routes/api.php`

Ensure the questions route supports the new query parameters:

```php
Route::get('/questions', [QuestionController::class, 'index']);
```

## Data Migration (Optional)

If you want to migrate existing questions to use sub_topic_id:

```php
// In a seeder or migration
foreach (Question::whereNull('sub_topic_id')->get() as $question) {
    if ($question->topic_id) {
        // Find or create a default sub_topic for this topic
        $subTopic = SubTopic::firstOrCreate([
            'topic_id' => $question->topic_id,
            'name' => 'General',
        ]);
        $question->sub_topic_id = $subTopic->id;
        $question->save();
    }
}
```

## Testing Checklist

- [ ] Run migrations successfully
- [ ] Test GET /api/questions with all new filters
- [ ] Test filter resolution logic (course_id → chapters → topics → sub_topics)
- [ ] Verify eager loading prevents N+1 queries
- [ ] Test backward compatibility with existing API calls
- [ ] Verify Question model relationships work correctly
- [ ] Test QuestionSettings model
- [ ] Performance test with large datasets

## Notes

1. **Backward Compatibility**: All legacy columns (course_id, chapter_id, topic_id) are kept. The new sub_topic_id is the primary anchor but is nullable to support gradual migration.

2. **Difficulty**: The new `difficulty` column is admin-controlled. The old `difficulty_level` (calculated from stats) can be kept for analytics purposes.

3. **Question Type**: The enum values have been updated to match the new simplified types. Old values like 'multiple_choice', 'blank', 'matching' are replaced with 'mcq', 'short_answer'.

4. **Performance**: The new indexes and eager loading should significantly improve query performance, especially for filtered results.

5. **Filter Resolution**: The backend implements the filter resolution logic where selecting a course automatically filters to all questions in that course's chapters → topics → sub_topics.
