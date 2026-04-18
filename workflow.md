# Question Creation Workflow Documentation

## Overview

This document outlines the complete workflow for creating questions in the Ofijan CMS system, based on analysis of the frontend QuestionEditor component and backend requirements.

## Supported Question Types

1. **Multiple Choice (MCQ)**
2. **True/False**
3. **Essay**
4. **Fill in the Blank**
5. **Matching** (Special handling)

---

## Frontend Form Analysis

### Common Fields (All Question Types)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `question_text` | string | Yes | Main question content |
| `instruction` | string | No | Instructions for students |
| `question_type` | enum | Yes | "multiple_choice" | "true_false" | "essay" | "matching" | "blank" |
| `exam_id` | number | Yes | Links question to specific exam |
| `topic_name` | string | Yes | Topic categorization |
| `topic_id` | number | No | Topic reference (0 if not found) |
| `created_by` | number | Yes | User ID who created question |
| `points` | number | Yes | Question weight/points |
| `explanation` | string | No | Answer explanation |
| `question_image` | string | No | Base64 image data |
| `approved` | boolean | Yes | Auto-approved on creation (always true) |

### Question-Specific Fields

#### Multiple Choice / True False
```typescript
options: Array<{
  question_id: number;    // Link to question
  option_text: string;    // Option content
  is_correct: boolean;    // Correct answer indicator
}>
```

#### Fill in the Blank
```typescript
options: Array<{
  question_id: number;    // Link to question
  option_text: string;    // The correct answer
  is_correct: boolean;    // Always true
}>
```

#### Essay
- No options array required

#### Matching (Special Case)
```typescript
matchingQuestions: Array<{
  id: number;
  question_text: string;  // Column A item
  question_image?: File;
  image_preview?: string;
  topic_name?: string;
  explanation?: string;
}>

globalOptions: Array<{
  id: number;
  option_text: string;    // Column B options
  letter: string;         // A, B, C, D, etc.
}>

correctAnswers: Map<number, string>  // question_id -> letter
```

---

## Request Payload Examples

### Multiple Choice
```json
{
  "question_text": "What is the capital of France?",
  "instruction": "Select the best answer from the given choices.",
  "question_type": "multiple_choice",
  "exam_id": 42,
  "topic_id": 15,
  "created_by": 123,
  "points": 5,
  "explanation": "Paris is the capital and largest city of France.",
  "question_image": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ...",
  "approved": true,
  "options": [
    {
      "option_text": "Paris",
      "is_correct": true
    },
    {
      "option_text": "London",
      "is_correct": false
    },
    {
      "option_text": "Berlin",
      "is_correct": false
    },
    {
      "option_text": "Madrid",
      "is_correct": false
    }
  ]
}
```

### True/False
```json
{
  "question_text": "The Earth is flat.",
  "instruction": "Determine whether the following statement is true or false.",
  "question_type": "true_false",
  "exam_id": 42,
  "topic_id": 12,
  "created_by": 123,
  "points": 2,
  "explanation": "The Earth is spherical, not flat.",
  "approved": true,
  "options": [
    {
      "option_text": "True",
      "is_correct": false
    },
    {
      "option_text": "False",
      "is_correct": true
    }
  ]
}
```

### Fill in the Blank
```json
{
  "question_text": "The largest planet in our solar system is _______.",
  "instruction": "Fill in the blanks with the most appropriate word or phrase.",
  "question_type": "blank",
  "exam_id": 42,
  "topic_id": 18,
  "created_by": 123,
  "points": 3,
  "explanation": "Jupiter is the largest planet in our solar system.",
  "approved": true,
  "options": [
    {
      "option_text": "Jupiter",
      "is_correct": true
    }
  ]
}
```

### Essay
```json
{
  "question_text": "Explain the process of photosynthesis.",
  "instruction": "Write a detailed explanatory answer. Review criteria before submitting.",
  "question_type": "essay",
  "exam_id": 42,
  "topic_id": 21,
  "created_by": 123,
  "points": 10,
  "explanation": "Photosynthesis is the process by which plants convert light energy into chemical energy.",
  "question_image": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ...",
  "approved": true
}
```

### Matching (Single Request with matching_pairs)
**Backend expects matching_pairs array, NOT multiple requests:**

```json
{
  "question_text": "Match the following items with their correct categories",
  "instruction": "Match each item in Column A with the correct corresponding item from Column B.",
  "question_type": "matching",
  "exam_id": 42,
  "topic_id": 25,
  "created_by": 123,
  "points": 8,
  "explanation": "Match each food item with its correct category.",
  "approved": true,
  "matching_pairs": [
    {
      "left_item": "Apple",
      "right_item": "Fruit"
    },
    {
      "left_item": "Carrot",
      "right_item": "Vegetable"
    },
    {
      "left_item": "Milk",
      "right_item": "Dairy"
    },
    {
      "left_item": "Beef",
      "right_item": "Meat"
    }
  ]
}
```

---

## Backend Workflow Steps (Actual Implementation)

### 1. Request Reception & Validation
```php
// From QuestionController@store method
$validator = Validator::make($request->all(), [
    'question_text' => 'required|string',
    'instruction' => 'nullable|string',
    'question_image' => 'nullable|string',
    'question_type' => 'required|in:multiple_choice,true_false,matching,essay,blank',
    'topic_id' => 'required|exists:topics,id',  // NOTE: topic_id required, not topic_name
    'exam_id' => 'required|exists:exams,id',
    'topic' => 'nullable|string',
    'answer' => 'nullable|string',
    'explanation' => 'nullable|string',
    'points' => 'nullable|integer|min:1',
    'created_by' => 'sometimes|nullable|exists:users,id',
    'approved' => 'nullable|boolean',
    'images' => 'nullable|array',
    'images.*' => 'nullable|image|max:5120|mimes:jpg,jpeg,png,gif,webp,svg',
    'matching_pairs' => 'nullable|array',
    'matching_pairs.*.left_item' => 'required_with:matching_pairs|string',
    'matching_pairs.*.right_item' => 'required_with:matching_pairs|string',
    'options' => 'nullable|array',
    'options.*.option_text' => 'required_with:options|string',
    'options.*.is_correct' => 'required_with:options|boolean',
]);
```

### 2. Question Creation (Database Transaction)
```php
return DB::transaction(function () use ($request) {
    $questionData = $request->except(['images', 'topic', 'matching_pairs', 'options']);

    // Auto-set created_by from authenticated user
    if (empty($questionData['created_by']) && $request->user()) {
        $questionData['created_by'] = $request->user()->id;
    }

    // Set order_number automatically
    if (!isset($questionData['order_number']) && isset($questionData['exam_id'])) {
        $questionData['order_number'] = Question::where('exam_id', $questionData['exam_id'])->max('order_number') + 1;
    }

    // Create question
    $question = Question::create($questionData);

    // Update encoder milestones
    Milestone::where('encoder_id', $question->created_by)
        ->where('target_type', 'questions')
        ->where('status', 'active')
        ->whereDate('period_start', '<=', now())
        ->whereDate('period_end', '>=', now())
        ->increment('current_count');
```

### 3. Question Type Specific Handling

#### Matching Questions
```php
// Handle matching pairs
if ($request->question_type === 'matching' && $request->has('matching_pairs')) {
    foreach ($request->matching_pairs as $pair) {
        MatchingPair::create([
            'question_id' => $question->id,
            'left_item' => $pair['left_item'],
            'right_item' => $pair['right_item'],
        ]);
    }
}
```

#### Standard Options (MCQ, True/False, Blank)
```php
// Handle standard options
if ($request->has('options')) {
    foreach ($request->options as $option) {
        QuestionOption::create([
            'question_id' => $question->id,
            'option_text' => $option['option_text'],
            'is_correct' => $option['is_correct'],
        ]);
    }
}
```

#### Multiple Images
```php
// Handle multiple images
if ($request->hasFile('images')) {
    $images = $request->file('images');
    foreach ($images as $index => $image) {
        if ($image instanceof \Illuminate\Http\UploadedFile) {
            $path = $this->imageService->uploadQuestionImage($image, $question->id);
            QuestionImage::create([
                'question_id' => $question->id,
                'image_url' => $path,
                'sort_order' => $index,
            ]);
        }
    }
}
```

### 4. Response Format
```php
// Load relationships and return resource
$question->load(['topic', 'options', 'createdBy', 'images', 'exam']);
return new QuestionResource($question);
```

---

## Validation Rules (Actual Backend Implementation)

### Common Validations
- `question_text`: Required, string
- `question_type`: Required, must be in: multiple_choice, true_false, matching, essay, blank
- `topic_id`: Required, must exist in topics table (NOT topic_name)
- `exam_id`: Required, must exist in exams table
- `points`: Optional, integer, min: 1
- `created_by`: Optional, exists in users table (auto-set from authenticated user)
- `instruction`: Optional, string
- `explanation`: Optional, string
- `question_image`: Optional, string (base64)
- `approved`: Optional, boolean

### Question Type Specific Validations

#### Multiple Choice
- `options`: Optional array
- `options.*.option_text`: Required with options, string
- `options.*.is_correct`: Required with options, boolean
- Backend does NOT enforce minimum/maximum option counts

#### True/False
- Same validation as Multiple Choice
- Backend expects exactly 2 options but doesn't enforce it

#### Fill in the Blank
- Same validation as Multiple Choice
- Backend expects exactly 1 option but doesn't enforce it

#### Essay
- No options validation
- No special requirements beyond common fields

#### Matching
- `matching_pairs`: Optional array
- `matching_pairs.*.left_item`: Required with matching_pairs, string
- `matching_pairs.*.right_item`: Required with matching_pairs, string
- Backend does NOT validate that left/right items are unique

---

## API Endpoints

### Role-Based Endpoints

#### Admin/Encoder
```
POST /api/admin/questions/add-to-exam/:examId
PUT /api/admin/questions/:id
```

#### Teacher
```
POST /api/teacher/questions/add-to-exam/:examId
PUT /api/teacher/questions/:id
```

#### Options
```
POST /api/question-options
PUT /api/question-options/:id
DELETE /api/question-options/:id
GET /api/question-options/question/:questionId
```

---

## Error Handling

### Common Errors
- **400 Bad Request**: Missing required fields, invalid data
- **401 Unauthorized**: User not authenticated
- **403 Forbidden**: Insufficient permissions
- **404 Not Found**: Exam or topic not found
- **422 Validation Error**: Data validation failed

### Error Response Format
```json
{
  "success": false,
  "error": "Detailed error message",
  "field": "field_name" // optional, for validation errors
}
```

---

## Special Considerations

### Matching Questions
- Frontend creates multiple separate questions
- Each Column A item becomes its own MCQ question
- All questions share the same global options pool
- Backend has no way to reconstruct original matching structure

### Image Handling
- Images stored as base64 strings in database
- No file system storage implemented
- Potential performance impact on large images

### Topic Management
- Topics auto-created if not found
- Uses exam's category_id for new topics
- Falls back to topic_id = 0 if creation fails

---

## Response Format Expectations

### Success Response
```json
{
  "success": true,
  "data": {
    "id": 123,
    "question_text": "...",
    "question_type": "multiple_choice",
    // ... other question fields
  }
}
```

### Array Response (some endpoints)
```json
{
  "success": true,
  "data": [
    {
      "id": 123,
      "question_text": "...",
      // ... other fields
    }
  ]
}
```

---

## Frontend-Backend Contract

### Frontend Responsibilities
1. Validate form data before submission
2. Handle topic resolution (create/find)
3. Format options array correctly
4. Handle role-based API calls
5. Process response format variations

### Backend Responsibilities
1. Validate all incoming data
2. Handle topic creation/lookup
3. Create question and options atomically
4. Link questions to exams
5. Return consistent response format

### Critical Integration Points
- Topic ID resolution
- Options creation for MCQ/TF/Blank
- Role-based endpoint selection
- Response format handling
- Error message consistency

---

## CRITICAL FINDINGS: Frontend vs Backend Discrepancies

### **MAJOR ARCHITECTURE MISMATCH**

#### 1. **Topic Handling**
- **Frontend**: Sends `topic_name` (string) and expects backend to create/find topic
- **Backend**: REQUIRES `topic_id` (integer) that must exist in topics table
- **Impact**: Frontend requests will FAIL with validation errors

#### 2. **Matching Questions Structure**
- **Frontend**: Creates multiple separate MCQ questions for each Column A item
- **Backend**: Expects single question with `matching_pairs` array
- **Impact**: Complete workflow mismatch - frontend creates wrong data structure

#### 3. **Options Structure**
- **Frontend**: Includes `question_id` in each option
- **Backend**: Expects only `option_text` and `is_correct` (auto-assigns question_id)
- **Impact**: Extra data ignored, but frontend sends unnecessary fields

### **VALIDATION GAPS**

#### 4. **Missing Backend Validation**
- **Problem**: Backend does NOT enforce minimum/maximum option counts
- **Risk**: MCQ with 0 options, TF with 5 options, etc.
- **Impact**: Invalid questions can be created

#### 5. **No Uniqueness Validation**
- **Problem**: No validation that matching pairs are unique
- **Risk**: Duplicate left_item or right_item values
- **Impact**: Confusing matching questions

### **DATA MODEL INCONSISTENCIES**

#### 6. **Question Model Fillable Fields**
```php
protected $fillable = [
    'question_text',
    'instruction',        // Frontend sends, backend accepts
    'question_image',    // Frontend sends base64, backend expects file uploads
    'question_type',
    'topic_id',          // Frontend sends topic_name
    'topic',             // Extra field not used
    'answer',            // Frontend doesn't send
    'explanation',
    'points',
    'created_by',
    'approved',
    'images',            // Frontend doesn't use this field
    'related_questions', // Frontend doesn't use this field
    'exam_id',
    'order_number',      // Auto-set by backend
];
```

#### 7. **Missing Relationship Models**
- **Frontend expects**: Essay answers, Blank answers stored separately
- **Backend has**: `EssayAnswer`, `BlankAnswer` models but frontend doesn't use them
- **Impact**: Inconsistent data storage patterns

### **API ENDPOINT MISMATCH**

#### 8. **Role-Based API Structure**
- **Frontend uses**: Different endpoints for admin/encoder vs teacher
- **Backend has**: Single `QuestionController` with role-based middleware
- **Impact**: Frontend may call wrong endpoints

## Known Issues & Risks

### High Priority
1. **Topic Resolution**: Frontend sends topic_name, backend requires topic_id
2. **Matching Architecture**: Frontend creates multiple questions, backend expects single
3. **Image Storage**: Base64 in database vs file uploads

### Medium Priority
1. **Validation Gaps**: No enforcement of option counts
2. **Bulk Operations**: Individual option creation inefficiency
3. **Response Format**: Different endpoints return different formats

### Low Priority
1. **Topic Duplication**: No prevention of duplicate topics
2. **Question Limits**: No limits on questions per exam
3. **Audit Trail**: No logging of question modifications

---

## Recommendations

### Immediate Fixes
1. Implement proper matching question data structure
2. Add comprehensive validation rules
3. Standardize API response formats
4. Implement file storage for images

### Future Improvements
1. Add bulk question creation endpoints
2. Implement question versioning
3. Add question import/export functionality
4. Implement advanced search and filtering
