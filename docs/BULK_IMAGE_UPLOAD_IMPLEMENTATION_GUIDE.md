# Bulk Image Upload Implementation Guide

## Overview
This implementation adds bulk image upload functionality for image-based exams in the Ofijan CMS. When an exam is configured with `question_mode: "image"`, administrators can upload multiple question images at once, with each image creating a separate question record.

## Frontend Implementation (COMPLETED)

### 1. New Component: BulkImageUploader
**File:** `src/components/questions/BulkImageUploader.tsx`

Features:
- Drag-and-drop file upload
- Support for JPG, JPEG, PNG, WEBP (max 10MB each)
- Image compression before upload
- Preview grid with filenames and order numbers
- Remove individual images before upload
- Upload progress indicator
- Error handling and display

### 2. Integration into QuestionEditor
**File:** `src/components/questions/QuestionEditor.tsx`

Changes:
- Added import for `BulkImageUploader`
- Added conditional render: when `questionMode === "image"` and `!isEditMode`, show bulk uploader instead of standard form
- Auto-detects exam's `question_mode` and switches to image mode automatically
- On successful upload, redirects to exam questions page

## Backend Implementation (REQUIRED)

### Step 1: Add Method to QuestionController
**File:** `ofijan-backend/app/Http/Controllers/Api/V1/Question/QuestionController.php`

Add the `bulkImageUpload` method to the QuestionController class. The code is provided in:
**File:** `docs/bulk-image-upload-endpoint.php`

Copy the entire `bulkImageUpload` method and paste it into QuestionController.php.

### Step 2: Register Route
**File:** `ofijan-backend/routes/api.php`

Add this route within the auth:sanctum middleware group:

```php
Route::post('/questions/bulk-image-upload', [QuestionController::class, 'bulkImageUpload']);
```

Example location (within the API v1 group):
```php
Route::middleware('auth:sanctum')->group(function () {
    // ... existing routes ...
    
    Route::post('/questions/bulk-image-upload', [QuestionController::class, 'bulkImageUpload']);
    
    // ... other question routes ...
});
```

### Step 3: Verify Dependencies
The endpoint uses existing services and models:
- `ImageService` - already exists in `app/Services/ImageService.php`
- `Question` model - already exists
- `QuestionImage` model - already exists
- `Milestone` model - already exists
- `Topic` model - already exists
- `DB` facade - Laravel default
- `Storage` facade - Laravel default

No new dependencies required.

## Database Schema (NO CHANGES REQUIRED)

The existing schema supports this feature:

### questions table
- `question_image` (nullable) - stores the image path
- `question_text` (required) - will use placeholder text "[Image-based question]"
- `question_type` - will use "multiple_choice" by default
- `exam_id` - links to exam
- `topic_id` - will use "General" topic if not specified
- `order_number` - auto-incremented based on existing questions

### question_images table
- `question_id` - links to question
- `image_url` - stores image path
- `sort_order` - for multiple images per question (not used in bulk upload)

### exam_questions table
- `exam_id` - links to exam
- `question_id` - links to question
- `order_number` - maintains question order in exam
- `points` - question points

## Image Storage (CONVENTION ALREADY EXISTS)

Images are stored using the existing `ImageService`:
- Path: `questions/{question_id}/` or `questions/`
- Disk: `public` disk
- Naming: `{slug}_{timestamp}_{random}.{extension}`
- URL generation: `Storage::disk('public')->url($path)`

## Testing Checklist

### 1. Backend Setup
- [ ] Add `bulkImageUpload` method to QuestionController.php
- [ ] Register route in api.php
- [ ] Clear Laravel cache: `php artisan cache:clear`
- [ ] Clear config cache: `php artisan config:clear`

### 2. Frontend Testing
- [ ] Navigate to `/admin/exams/{examId}/questions/create` for an image-based exam
- [ ] Verify bulk uploader is displayed instead of standard form
- [ ] Test drag-and-drop functionality
- [ ] Test file selection via click
- [ ] Verify image previews display correctly
- [ ] Test removing individual images
- [ ] Test "Clear All" button
- [ ] Upload 1-5 images and verify success
- [ ] Upload 20+ images to test bulk operation
- [ ] Verify redirect to questions page after successful upload
- [ ] Verify questions appear in correct order

### 3. Error Handling
- [ ] Test with non-image files (should be rejected)
- [ ] Test with unsupported formats (e.g., GIF, BMP)
- [ ] Test with files > 10MB (should be rejected)
- [ ] Test with no images selected (should show error)
- [ ] Test with invalid exam_id (should show 404)
- [ ] Test without authentication (should show 401)

### 4. Data Verification
- [ ] Check that each image creates a separate question record
- [ ] Verify `question_image` field is populated
- [ ] Verify `question_text` contains placeholder
- [ ] Verify `order_number` increments correctly
- [ ] Verify questions are attached to exam in `exam_questions` table
- [ ] Verify images are stored in correct directory
- [ ] Verify milestone counter increments

### 5. Non-Image-Based Exams
- [ ] Navigate to `/admin/exams/{textExamId}/questions/create`
- [ ] Verify standard question form is displayed
- [ ] Verify bulk uploader is NOT shown
- [ ] Test normal question creation still works

## Acceptance Criteria Verification

1. **Open `/admin/exams/10873/questions/create` for an image-based exam**
   - Requires exam with `question_mode: "image"` in database
   - Frontend auto-detects this and shows bulk uploader

2. **Page shows bulk image uploader instead of standard form**
   - Conditional render in QuestionEditor: `questionMode === "image" && !isEditMode`

3. **Select 20 question images and upload in one operation**
   - Bulk uploader accepts multiple files
   - All images processed in single API call

4. **System creates 20 image-based question records in correct order**
   - Backend creates one question per image
   - `order_number` increments sequentially

5. **Each question displays its corresponding image**
   - `question_image` field populated with storage path
   - Image accessible via public URL

6. **No correct answer, explanation, Bloom level, or options required**
   - Backend uses placeholder text for `question_text`
   - No options created for image-based questions
   - Other metadata fields are optional

7. **Normal question form remains unchanged for non-image-based exams**
   - Conditional render only applies when `questionMode === "image"`
   - Standard form shown for text-based exams

8. **Existing questions and exams remain unaffected**
   - Only creates new questions
   - Does not modify existing records
   - Uses existing database schema

## Known Limitations

1. **Question Text Placeholder**: Uses "[Image-based question]" as placeholder. This is required by database schema but not displayed to students in image-based mode.

2. **Question Type**: Defaults to "multiple_choice" even though no options are created. This is a database requirement but doesn't affect image-based exams.

3. **Topic Assignment**: All bulk-uploaded questions are assigned to a "General" topic. This can be customized in the backend if needed.

4. **No Partial Success Handling**: If one image fails, the transaction rolls back. All or nothing approach. Could be enhanced to allow partial success.

5. **No Image Reordering**: Images are uploaded in the order selected. To reorder, remove and re-add images.

## Future Enhancements

1. Add ability to reorder images before upload
2. Add batch editing after upload (e.g., assign different topics)
3. Add progress tracking for large uploads
4. Add support for ZIP file uploads
5. Add image preview in exam taking view
6. Add ability to edit individual questions after bulk upload
7. Add validation for minimum/maximum image dimensions
8. Add support for bulk upload with CSV metadata file

## Troubleshooting

### Issue: Bulk uploader not showing
- Verify exam has `question_mode: "image"` in database
- Check browser console for JavaScript errors
- Verify QuestionEditor is detecting the mode correctly

### Issue: Upload fails with 404
- Verify route is registered in api.php
- Check route is within auth:sanctum middleware group
- Clear Laravel cache

### Issue: Upload fails with 401
- Verify user is authenticated
- Check token is valid and not expired
- Verify user has admin/encoder role

### Issue: Images not storing
- Verify storage disk is configured correctly
- Check `public/questions/` directory is writable
- Verify ImageService is working

### Issue: Questions not appearing in exam
- Verify `exam_questions` table is populated
- Check `order_number` values are correct
- Verify exam questions page queries the correct data

## Files Changed

### Frontend
- `src/components/questions/BulkImageUploader.tsx` (NEW)
- `src/components/questions/QuestionEditor.tsx` (MODIFIED)

### Backend (Manual Steps Required)
- `ofijan-backend/app/Http/Controllers/Api/V1/Question/QuestionController.php` (ADD METHOD)
- `ofijan-backend/routes/api.php` (ADD ROUTE)

### Documentation
- `docs/bulk-image-upload-endpoint.php` (NEW - backend code reference)
- `docs/BULK_IMAGE_UPLOAD_IMPLEMENTATION_GUIDE.md` (NEW - this file)
